import { useEffect, useState } from 'react';
import {
  activateDeployment,
  deployProject,
  fetchDeployments,
} from '../api/projectsApi';

const STATUS_CLASS = {
  Ready: 'status-ready',
  Building: 'status-building',
  Failed: 'status-failed',
  'Not Deployed': 'status-idle',
};

export function ProjectDetail({
  project,
  onBack,
  onEdit,
  onDelete,
  onProjectUpdated,
  isDeleting,
}) {
  const [deployments, setDeployments] = useState([]);
  const [selectedDeploymentId, setSelectedDeploymentId] = useState(null);
  const [activeAppUrl, setActiveAppUrl] = useState(project.activeAppUrl || null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isDeploying, setIsDeploying] = useState(false);
  const [deployError, setDeployError] = useState('');

  useEffect(() => {
    let ignore = false;
    fetchDeployments(project.id)
      .then((data) => {
        if (ignore) return;
        setDeployments(data.deployments || []);
        setActiveAppUrl(data.activeAppUrl || null);
        if (data.deployments?.length > 0) {
          setSelectedDeploymentId(data.deployments[0].id);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setDeployError(err.message || 'Could not load deployment history.');
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoadingHistory(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [project.id]);

  const selectedDeployment =
    deployments.find((d) => d.id === selectedDeploymentId) || deployments[0];

  async function handleDeploy() {
    setIsDeploying(true);
    setDeployError('');
    try {
      const result = await deployProject(project.id);
      setDeployments((prev) => [result.deployment, ...prev]);
      setSelectedDeploymentId(result.deployment.id);
      setActiveAppUrl(result.appUrl || null);
      onProjectUpdated(result.project);
    } catch (err) {
      setDeployError(err.message || 'Deployment failed.');
      if (err.payload?.deployment) {
        setDeployments((prev) => [err.payload.deployment, ...prev]);
        setSelectedDeploymentId(err.payload.deployment.id);
      }
      if (err.payload?.project) {
        onProjectUpdated(err.payload.project);
      }
    } finally {
      setIsDeploying(false);
    }
  }

  async function handleActivate(deploymentId) {
    setDeployError('');
    try {
      const result = await activateDeployment(project.id, deploymentId);
      setActiveAppUrl(result.appUrl);
      setSelectedDeploymentId(deploymentId);
    } catch (err) {
      setDeployError(err.message || 'Could not serve this deployment.');
    }
  }

  function handleDeleteClick() {
    if (window.confirm(`Remove "${project.name}" from your dashboard?`)) {
      onDelete(project.id);
    }
  }

  const canDeploy = project.appType !== 'MERN';
  const statusClass = STATUS_CLASS[project.status] || 'status-idle';

  return (
    <section className="detail-view" aria-labelledby="detail-heading">
      <div className="detail-top">
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          ← Back to Projects
        </button>

        <div className="detail-actions">
          {activeAppUrl && (
            <a
              href={activeAppUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-primary"
            >
              Open App ↗
            </a>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onEdit(project)}
            disabled={isDeleting || isDeploying}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={handleDeleteClick}
            disabled={isDeleting || isDeploying}
          >
            {isDeleting ? 'Removing...' : 'Remove'}
          </button>
          {canDeploy ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleDeploy}
              disabled={isDeploying || isDeleting}
            >
              {isDeploying ? 'Building & Deploying...' : 'Deploy'}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-disabled"
              disabled
              title="MERN backend execution will be added in Phase 5"
            >
              Deploy (Phase 5)
            </button>
          )}
        </div>
      </div>

      {deployError && (
        <div className="banner banner-error" role="alert">
          <span>{deployError}</span>
        </div>
      )}

      <div className="panel">
        <div className="card-header">
          <div>
            <h2 id="detail-heading">{project.name}</h2>
            <p className="card-path">{project.localPath}</p>
            {activeAppUrl && (
              <p className="meta-text">
                Serving at:{' '}
                <a href={activeAppUrl} target="_blank" rel="noreferrer">
                  {activeAppUrl}
                </a>
              </p>
            )}
          </div>
          <div className="detail-badges">
            <span className="badge badge-type">{project.appType}</span>
            <span className={`badge ${statusClass}`}>{project.status}</span>
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div className="panel">
          <h3>Deployment History</h3>
          {isLoadingHistory ? (
            <p className="muted-text">Loading history...</p>
          ) : deployments.length === 0 ? (
            <p className="muted-text">
              No deployments yet. Click Deploy to build and serve this {project.appType} app.
            </p>
          ) : (
            <ul className="history-list">
              {deployments.map((dep) => (
                <li key={dep.id} className="history-row">
                  <button
                    type="button"
                    className={`history-item ${
                      selectedDeployment?.id === dep.id ? 'active' : ''
                    }`}
                    onClick={() => setSelectedDeploymentId(dep.id)}
                  >
                    <div>
                      <strong>{dep.version}</strong> · {dep.status}
                    </div>
                    <div className="muted-text">{dep.createdAt}</div>
                  </button>
                  {dep.status === 'Ready' && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleActivate(dep.id)}
                    >
                      Serve
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="panel">
          <h3>Build Logs</h3>
          {selectedDeployment ? (
            <pre className="logs-panel" aria-label="Build output logs">
              {selectedDeployment.buildLog || 'No log output recorded.'}
            </pre>
          ) : (
            <p className="muted-text">
              Select a deployment to view its build output.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
