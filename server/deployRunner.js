import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DEPLOYMENTS_ROOT = path.join(__dirname, 'deployments');

// Keep track of active static servers per projectId: { server, port, url }
const activeServers = new Map();

export function getActiveAppUrl(projectId) {
  return activeServers.get(projectId)?.url || null;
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

    const existing = activeServers.get(projectId);
    if (existing) {
      existing.server.close();
      activeServers.delete(projectId);
    }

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
