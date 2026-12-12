const API_BASE = 'http://127.0.0.1:4000/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export function fetchProjects() {
  return request('/projects');
}

export function createProject(project) {
  return request('/projects', {
    method: 'POST',
    body: JSON.stringify(project),
  });
}

export function updateProject(id, project) {
  return request(`/projects/${id}`, {
    method: 'PUT',
    body: JSON.stringify(project),
  });
}

export function deleteProject(id) {
  return request(`/projects/${id}`, {
    method: 'DELETE',
  });
}

export function fetchDeployments(projectId) {
  return request(`/projects/${projectId}/deployments`);
}

export async function deployProject(projectId) {
  const response = await fetch(`${API_BASE}/projects/${projectId}/deploy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Deploy failed (${response.status})`);
    error.payload = data;
    throw error;
  }
  return data;
}

export function activateDeployment(projectId, deploymentId) {
  return request(`/projects/${projectId}/deployments/${deploymentId}/activate`, {
    method: 'POST',
  });
}
