import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEPLOYMENTS_ROOT = path.join(__dirname, 'deployments');

// Keep track of active servers/processes per projectId: { server?, process?, port, url }
const activeServers = new Map();

export function getActiveAppUrl(projectId) {
  return activeServers.get(projectId)?.url || null;
}

function stopActiveServer(projectId) {
  const existing = activeServers.get(projectId);
  if (!existing) return;
  if (existing.server) {
    existing.server.close();
  }
  if (existing.process && !existing.process.killed) {
    existing.process.kill();
  }
  activeServers.delete(projectId);
}

function ensureDirectory(localPath) {
  const resolved = path.resolve(localPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Project folder does not exist: ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error(`Path is not a folder: ${resolved}`);
  }
  return resolved;
}

function runCommand(cmd, args, cwd, env = process.env) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      cwd,
      env,
      shell: process.platform === 'win32',
    });

    let log = '';
    child.stdout.on('data', (chunk) => {
      log += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      log += chunk.toString();
    });

    child.on('error', (err) => {
      resolve({
        success: false,
        log: `${log}\nFailed to start process: ${err.message}`.trim(),
      });
    });

    child.on('close', (code) => {
      resolve({
        success: code === 0,
        log: log.trim() || `Process exited with code ${code}.`,
      });
    });
  });
}

function copyProjectFiles(sourceDir, targetDir, excludedNames = []) {
  const excluded = new Set(['.git', 'node_modules', ...excludedNames]);
  fs.mkdirSync(targetDir, { recursive: true });
  fs.cpSync(sourceDir, targetDir, {
    recursive: true,
    filter: (src) => {
      const base = path.basename(src);
      return !excluded.has(base);
    },
  });
}

export function validateViteProject(localPath) {
  const resolved = path.resolve(localPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Project folder does not exist: ${resolved}`);
  }

  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error(`Path is not a folder: ${resolved}`);
  }

  const pkgPath = path.join(resolved, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    throw new Error(`No package.json found in: ${resolved}`);
  }

  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  } catch {
    throw new Error(`Could not parse package.json in: ${resolved}`);
  }

  if (!pkg.scripts || !pkg.scripts.build) {
    throw new Error('package.json does not define a "build" script.');
  }

  return resolved;
}

export function runViteBuild(projectPath) {
  return new Promise((resolve) => {
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    const child = spawn(npmCmd, ['run', 'build'], {
      cwd: projectPath,
      shell: process.platform === 'win32',
    });

    let log = '';
    child.stdout.on('data', (chunk) => {
      log += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      log += chunk.toString();
    });

    child.on('error', (err) => {
      resolve({
        success: false,
        log: `${log}\nFailed to start build process: ${err.message}`.trim(),
      });
    });

    child.on('close', (code) => {
      resolve({
        success: code === 0,
        log: log.trim() || `Build exited with code ${code}.`,
      });
    });
  });
}

export function copyBuildOutput(projectPath, projectId, version) {
  const distPath = path.join(projectPath, 'dist');
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Build finished, but no "dist" folder was found at: ${distPath}`
    );
  }

  const targetDir = path.join(DEPLOYMENTS_ROOT, `project-${projectId}`, version);
  fs.mkdirSync(targetDir, { recursive: true });
  fs.cpSync(distPath, targetDir, { recursive: true });
  return targetDir;
}

export function serveDeployment(projectId, outputDir) {
  return new Promise((resolve, reject) => {
    if (!outputDir || !fs.existsSync(outputDir)) {
      return reject(
        new Error(`Deployment folder is missing: ${outputDir || '(none)'}`)
      );
    }

    stopActiveServer(projectId);

    const app = express();
    app.use(express.static(outputDir));
    app.get('/{*splat}', (req, res) => {
      res.sendFile(path.join(outputDir, 'index.html'));
    });

    const port = 4100 + Number(projectId);
    const server = app.listen(port, '127.0.0.1', () => {
      const url = `http://127.0.0.1:${port}/`;
      activeServers.set(projectId, { server, port, url });
      resolve(url);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        reject(
          new Error(
            `Port ${port} is already in use on 127.0.0.1. Stop the other process using port ${port} and try again.`
          )
        );
      } else {
        reject(new Error(`Failed to start local app server: ${err.message}`));
      }
    });
  });
}


// --- Static (HTML / CSS / JS) ---

export function validateStaticProject(localPath) {
  const resolved = ensureDirectory(localPath);
  const indexPath = path.join(resolved, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`No index.html found in: ${resolved}`);
  }
  return resolved;
}

export function copyStaticOutput(projectPath, projectId, version) {
  const targetDir = path.join(DEPLOYMENTS_ROOT, `project-${projectId}`, version);
  copyProjectFiles(projectPath, targetDir);
  return targetDir;
}

// --- Python ---

const PYTHON_ENTRY_FILES = ['app.py', 'main.py', 'server.py', 'manage.py'];

function findPythonEntry(dir) {
  return PYTHON_ENTRY_FILES.find((file) => fs.existsSync(path.join(dir, file)));
}

function resolvePythonExecutable(sourceDir) {
  const candidates =
    process.platform === 'win32'
      ? [
          path.join(sourceDir, '.venv', 'Scripts', 'python.exe'),
          path.join(sourceDir, 'venv', 'Scripts', 'python.exe'),
          'python',
          'py',
        ]
      : [
          path.join(sourceDir, '.venv', 'bin', 'python'),
          path.join(sourceDir, 'venv', 'bin', 'python'),
          'python3',
          'python',
        ];

  for (const candidate of candidates) {
    if (candidate.includes(path.sep)) {
      if (fs.existsSync(candidate)) return candidate;
    } else {
      return candidate;
    }
  }
  return 'python';
}

export function validatePythonProject(localPath) {
  const resolved = ensureDirectory(localPath);
  const entry = findPythonEntry(resolved);
  if (!entry) {
    throw new Error(
      `No Python entry file (${PYTHON_ENTRY_FILES.join(', ')}) found in: ${resolved}`
    );
  }
  return resolved;
}

export function copyPythonProject(projectPath, projectId, version) {
  const targetDir = path.join(DEPLOYMENTS_ROOT, `project-${projectId}`, version);
  copyProjectFiles(projectPath, targetDir, ['__pycache__', '.venv', 'venv']);
  return targetDir;
}

function spawnLongRunningProcess(projectId, cmd, args, cwd, extraEnv) {
  return new Promise((resolve, reject) => {
    stopActiveServer(projectId);

    const port = 4100 + Number(projectId);
    const url = `http://127.0.0.1:${port}/`;

    const child = spawn(cmd, args, {
      cwd,
      env: {
        ...process.env,
        PORT: String(port),
        SERVER_PORT: String(port),
        HOST: '127.0.0.1',
        ...extraEnv,
      },
      shell: process.platform === 'win32',
    });

    let startupLog = '';
    let settled = false;

    const onData = (chunk) => {
      startupLog += chunk.toString();
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);

    child.on('error', (err) => {
      if (!settled) {
        settled = true;
        reject(new Error(`Failed to start process: ${err.message}`));
      }
    });

    child.on('exit', (code) => {
      activeServers.delete(projectId);
      if (!settled) {
        settled = true;
        reject(
          new Error(
            `Process exited immediately with code ${code}.\n${startupLog}`.trim()
          )
        );
      }
    });

    setTimeout(() => {
      if (!settled) {
        settled = true;
        activeServers.set(projectId, { process: child, port, url });
        resolve(url);
      }
    }, 1200);
  });
}

function isStreamlitProject(outputDir, entry) {
  if (fs.existsSync(path.join(outputDir, '.streamlit'))) return true;
  const reqPath = path.join(outputDir, 'requirements.txt');
  if (fs.existsSync(reqPath)) {
    const reqs = fs.readFileSync(reqPath, 'utf8').toLowerCase();
    if (reqs.includes('streamlit')) return true;
  }
  const entryPath = path.join(outputDir, entry);
  if (fs.existsSync(entryPath)) {
    const head = fs.readFileSync(entryPath, 'utf8').slice(0, 2000);
    if (head.includes('import streamlit') || head.includes('from streamlit')) {
      return true;
    }
  }
  return false;
}

export function servePythonDeployment(projectId, outputDir, sourcePath) {
  const entry = findPythonEntry(outputDir);
  if (!entry) {
    return Promise.reject(
      new Error(`No Python entry file found in: ${outputDir}`)
    );
  }

  const pythonCmd = resolvePythonExecutable(sourcePath || outputDir);
  const port = 4100 + Number(projectId);
  let args;
  if (isStreamlitProject(outputDir, entry)) {
    args = [
      '-m',
      'streamlit',
      'run',
      entry,
      '--server.port',
      String(port),
      '--server.address',
      '127.0.0.1',
      '--server.headless',
      'true',
    ];
  } else if (entry === 'manage.py') {
    args = [entry, 'runserver', `127.0.0.1:${port}`];
  } else {
    args = [entry];
  }

  return spawnLongRunningProcess(projectId, pythonCmd, args, outputDir, {});
}

// --- Java ---

function findFilesByExt(dir, ext) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(ext))
    .map((name) => path.join(dir, name));
}

export function validateJavaProject(localPath) {
  const resolved = ensureDirectory(localPath);
  const hasPom = fs.existsSync(path.join(resolved, 'pom.xml'));
  const hasGradle =
    fs.existsSync(path.join(resolved, 'build.gradle')) ||
    fs.existsSync(path.join(resolved, 'build.gradle.kts'));
  const hasJava = findFilesByExt(resolved, '.java').length > 0;
  const hasJar = findFilesByExt(resolved, '.jar').length > 0;

  if (!hasPom && !hasGradle && !hasJava && !hasJar) {
    throw new Error(
      `No pom.xml, build.gradle, .java, or .jar files found in: ${resolved}`
    );
  }
  return resolved;
}

export async function buildJavaProject(projectPath, projectId, version) {
  const targetDir = path.join(DEPLOYMENTS_ROOT, `project-${projectId}`, version);
  copyProjectFiles(projectPath, targetDir);

  if (fs.existsSync(path.join(targetDir, 'pom.xml'))) {
    const mvnw =
      process.platform === 'win32'
        ? path.join(targetDir, 'mvnw.cmd')
        : path.join(targetDir, 'mvnw');
    const cmd = fs.existsSync(mvnw) ? mvnw : 'mvn';
    const result = await runCommand(cmd, ['package', '-DskipTests'], targetDir);
    return { ...result, outputDir: targetDir };
  }

  if (
    fs.existsSync(path.join(targetDir, 'build.gradle')) ||
    fs.existsSync(path.join(targetDir, 'build.gradle.kts'))
  ) {
    const gradlew =
      process.platform === 'win32'
        ? path.join(targetDir, 'gradlew.bat')
        : path.join(targetDir, 'gradlew');
    const cmd = fs.existsSync(gradlew) ? gradlew : 'gradle';
    const result = await runCommand(cmd, ['build', '-x', 'test'], targetDir);
    return { ...result, outputDir: targetDir };
  }

  const javaFiles = findFilesByExt(targetDir, '.java');
  if (javaFiles.length > 0) {
    const result = await runCommand(
      'javac',
      javaFiles.map((f) => path.basename(f)),
      targetDir
    );
    return { ...result, outputDir: targetDir };
  }

  return {
    success: true,
    log: 'Pre-built JAR detected. Skipping compilation.',
    outputDir: targetDir,
  };
}

function findRunnableJar(outputDir) {
  const searchDirs = [
    path.join(outputDir, 'target'),
    path.join(outputDir, 'build', 'libs'),
    outputDir,
  ];
  for (const dir of searchDirs) {
    const jars = findFilesByExt(dir, '.jar').filter(
      (j) => !j.endsWith('-plain.jar') && !path.basename(j).startsWith('original-')
    );
    if (jars.length > 0) return jars[0];
  }
  return null;
}

export function serveJavaDeployment(projectId, outputDir) {
  const jarPath = findRunnableJar(outputDir);
  if (jarPath) {
    return spawnLongRunningProcess(
      projectId,
      'java',
      ['-jar', jarPath],
      outputDir,
      {}
    );
  }

  const classFiles = findFilesByExt(outputDir, '.class');
  if (classFiles.length > 0) {
    const preferred =
      classFiles.find((f) =>
        ['Main.class', 'App.class', 'Server.class'].includes(path.basename(f))
      ) || classFiles[0];
    const mainClass = path.basename(preferred, '.class');
    return spawnLongRunningProcess(
      projectId,
      'java',
      ['-cp', outputDir, mainClass],
      outputDir,
      {}
    );
  }

  return Promise.reject(
    new Error(`No runnable .jar or .class file found in: ${outputDir}`)
  );
}
