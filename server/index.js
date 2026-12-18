import express from 'express';
import cors from 'cors';
import db from './db.js';
import {
  buildJavaProject,
  copyBuildOutput,
  copyPythonProject,
  copyStaticOutput,
  getActiveAppUrl,
  runViteBuild,
  serveDeployment,
  serveJavaDeployment,
  servePythonDeployment,
  validateJavaProject,
  validatePythonProject,
  validateStaticProject,
  validateViteProject,
} from './deployRunner.js';

const ALLOWED_APP_TYPES = new Set(['Vite', 'MERN', 'Static', 'Python', 'Java']);

function normalizeAppType(value) {
  return ALLOWED_APP_TYPES.has(value) ? value : 'Vite';
}

async function serveByAppType(project, outputDir) {
  if (project.app_type === 'Python') {
    return servePythonDeployment(project.id, outputDir, project.local_path);
  }
  if (project.app_type === 'Java') {
    return serveJavaDeployment(project.id, outputDir);
  }
  return serveDeployment(project.id, outputDir);
}

const app = express();
const HOST = '127.0.0.1';
const PORT = 4000;

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
  })
);
app.use(express.json());

function mapProject(row) {
  return {
    id: row.id,
    name: row.name,
    localPath: row.local_path,
    appType: row.app_type,
    status: row.status,
    activeAppUrl: getActiveAppUrl(row.id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapDeployment(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    version: row.version,
    status: row.status,
    outputDir: row.output_dir,
    buildLog: row.build_log,
    createdAt: row.created_at,
  };
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/projects', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM projects ORDER BY id DESC')
    .all();
  res.json(rows.map(mapProject));
});

app.post('/api/projects', (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const localPath =
    typeof req.body.localPath === 'string' ? req.body.localPath.trim() : '';
  const appType = normalizeAppType(req.body.appType);

  if (!name) {
    return res.status(400).json({ error: 'Project name is required.' });
  }
  if (!localPath) {
    return res.status(400).json({ error: 'Local folder path is required.' });
  }

  const result = db
    .prepare(
      'INSERT INTO projects (name, local_path, app_type) VALUES (?, ?, ?)'
    )
    .run(name, localPath, appType);

  const created = db
    .prepare('SELECT * FROM projects WHERE id = ?')
    .get(result.lastInsertRowid);

  res.status(201).json(mapProject(created));
});

app.put('/api/projects/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid project ID.' });
  }

  const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Project not found.' });
  }

  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const localPath =
    typeof req.body.localPath === 'string' ? req.body.localPath.trim() : '';
  const appType = normalizeAppType(req.body.appType);

  if (!name) {
    return res.status(400).json({ error: 'Project name is required.' });
  }
  if (!localPath) {
    return res.status(400).json({ error: 'Local folder path is required.' });
  }

  db.prepare(
    `UPDATE projects
     SET name = ?, local_path = ?, app_type = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(name, localPath, appType, id);

  const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.json(mapProject(updated));
});

app.delete('/api/projects/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid project ID.' });
  }

  const result = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  if (result.changes === 0) {
    return res.status(404).json({ error: 'Project not found.' });
  }

  res.json({ deleted: true, id });
});

app.get('/api/projects/:id/deployments', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid project ID.' });
  }

  const rows = db
    .prepare('SELECT * FROM deployments WHERE project_id = ? ORDER BY id DESC')
    .all(id);

  res.json({
    deployments: rows.map(mapDeployment),
    activeAppUrl: getActiveAppUrl(id),
  });
});

app.post('/api/projects/:id/deploy', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: 'Invalid project ID.' });
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found.' });
  }

  if (project.app_type === 'MERN') {
    return res
      .status(400)
      .json({ error: 'MERN projects are not supported for deployment yet.' });
  }

  const countRow = db
    .prepare('SELECT COUNT(*) AS count FROM deployments WHERE project_id = ?')
    .get(id);
  const version = `v${countRow.count + 1}`;

  let validatedPath;
  try {
    if (project.app_type === 'Static') {
      validatedPath = validateStaticProject(project.local_path);
    } else if (project.app_type === 'Python') {
      validatedPath = validatePythonProject(project.local_path);
    } else if (project.app_type === 'Java') {
      validatedPath = validateJavaProject(project.local_path);
    } else {
      validatedPath = validateViteProject(project.local_path);
    }
  } catch (err) {
    const insertFailed = db
      .prepare(
        `INSERT INTO deployments (project_id, version, status, output_dir, build_log)
         VALUES (?, ?, 'Failed', NULL, ?)`
      )
      .run(id, version, err.message);
    db.prepare(
      `UPDATE projects SET status = 'Failed', updated_at = datetime('now') WHERE id = ?`
    ).run(id);

    const deployment = db
      .prepare('SELECT * FROM deployments WHERE id = ?')
      .get(insertFailed.lastInsertRowid);
    const updatedProject = db
      .prepare('SELECT * FROM projects WHERE id = ?')
      .get(id);

    return res.status(400).json({
      error: err.message,
      project: mapProject(updatedProject),
      deployment: mapDeployment(deployment),
    });
  }

  let buildLog = '';
  let outputDir = null;

  if (project.app_type === 'Vite') {
    const buildResult = await runViteBuild(validatedPath);
    buildLog = buildResult.log;
    if (!buildResult.success) {
      const insertFailed = db
        .prepare(
          `INSERT INTO deployments (project_id, version, status, output_dir, build_log)
           VALUES (?, ?, 'Failed', NULL, ?)`
        )
        .run(id, version, buildLog);
      db.prepare(
        `UPDATE projects SET status = 'Failed', updated_at = datetime('now') WHERE id = ?`
      ).run(id);

      const deployment = db
        .prepare('SELECT * FROM deployments WHERE id = ?')
        .get(insertFailed.lastInsertRowid);
      const updatedProject = db
        .prepare('SELECT * FROM projects WHERE id = ?')
        .get(id);

      return res.status(500).json({
        error: 'Vite build failed. Check the build logs for details.',
        project: mapProject(updatedProject),
        deployment: mapDeployment(deployment),
      });
    }
    outputDir = copyBuildOutput(validatedPath, id, version);
  } else if (project.app_type === 'Static') {
    outputDir = copyStaticOutput(validatedPath, id, version);
    buildLog = 'Static HTML/CSS/JS files copied and ready to serve.';
  } else if (project.app_type === 'Python') {
    outputDir = copyPythonProject(validatedPath, id, version);
    buildLog = 'Python project files copied. Starting Python server...';
  } else if (project.app_type === 'Java') {
    const buildResult = await buildJavaProject(validatedPath, id, version);
    buildLog = buildResult.log;
    if (!buildResult.success) {
      const insertFailed = db
        .prepare(
          `INSERT INTO deployments (project_id, version, status, output_dir, build_log)
           VALUES (?, ?, 'Failed', NULL, ?)`
        )
        .run(id, version, buildLog);
      db.prepare(
        `UPDATE projects SET status = 'Failed', updated_at = datetime('now') WHERE id = ?`
      ).run(id);

      const deployment = db
        .prepare('SELECT * FROM deployments WHERE id = ?')
        .get(insertFailed.lastInsertRowid);
      const updatedProject = db
        .prepare('SELECT * FROM projects WHERE id = ?')
        .get(id);

      return res.status(500).json({
        error: 'Java build failed. Check the build logs for details.',
        project: mapProject(updatedProject),
        deployment: mapDeployment(deployment),
      });
    }
    outputDir = buildResult.outputDir;
  }

  try {
    const appUrl = await serveByAppType(project, outputDir);

    const insertReady = db
      .prepare(
        `INSERT INTO deployments (project_id, version, status, output_dir, build_log)
         VALUES (?, ?, 'Ready', ?, ?)`
      )
      .run(id, version, outputDir, buildLog);
    db.prepare(
      `UPDATE projects SET status = 'Ready', updated_at = datetime('now') WHERE id = ?`
    ).run(id);

    const deployment = db
      .prepare('SELECT * FROM deployments WHERE id = ?')
      .get(insertReady.lastInsertRowid);
    const updatedProject = db
      .prepare('SELECT * FROM projects WHERE id = ?')
      .get(id);

    return res.status(201).json({
      project: mapProject(updatedProject),
      deployment: mapDeployment(deployment),
      appUrl,
    });
  } catch (err) {
    const insertFailed = db
      .prepare(
        `INSERT INTO deployments (project_id, version, status, output_dir, build_log)
         VALUES (?, ?, 'Failed', NULL, ?)`
      )
      .run(id, version, `${buildLog}\n\n${err.message}`.trim());
    db.prepare(
      `UPDATE projects SET status = 'Failed', updated_at = datetime('now') WHERE id = ?`
    ).run(id);

    const deployment = db
      .prepare('SELECT * FROM deployments WHERE id = ?')
      .get(insertFailed.lastInsertRowid);
    const updatedProject = db
      .prepare('SELECT * FROM projects WHERE id = ?')
      .get(id);

    return res.status(500).json({
      error: err.message,
      project: mapProject(updatedProject),
      deployment: mapDeployment(deployment),
    });
  }
});

app.post('/api/projects/:id/deployments/:deploymentId/activate', async (req, res) => {
  const id = Number(req.params.id);
  const deploymentId = Number(req.params.deploymentId);
  if (!Number.isInteger(id) || !Number.isInteger(deploymentId)) {
    return res.status(400).json({ error: 'Invalid project or deployment ID.' });
  }

  const deployment = db
    .prepare('SELECT * FROM deployments WHERE id = ? AND project_id = ?')
    .get(deploymentId, id);
  if (!deployment) {
    return res.status(404).json({ error: 'Deployment not found.' });
  }
  if (deployment.status !== 'Ready') {
    return res
      .status(400)
      .json({ error: 'Only successful (Ready) deployments can be opened.' });
  }

  try {
    const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
    const appUrl = await serveByAppType(project, deployment.output_dir);
    return res.json({ appUrl, deployment: mapDeployment(deployment) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`Platform API listening at http://${HOST}:${PORT}`);
});
