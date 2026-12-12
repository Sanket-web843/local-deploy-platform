const STATUS_CLASS = {
  Ready: 'status-ready',
  Building: 'status-building',
  Failed: 'status-failed',
  'Not Deployed': 'status-idle',
};

export function ProjectCard({ project, onSelect }) {
  const statusClass = STATUS_CLASS[project.status] || 'status-idle';

  return (
    <article className="project-card">
      <div className="card-header">
        <h3 className="card-title">{project.name}</h3>
        <span className={`badge ${statusClass}`}>{project.status}</span>
      </div>

      <p className="card-path" title={project.localPath}>
        {project.localPath}
      </p>

      <div className="card-meta">
        <span className="badge badge-type">{project.appType}</span>
        <span className="meta-text">Updated: {project.updatedAt}</span>
      </div>

      <div className="card-actions">
        <button
          type="button"
          className="btn btn-secondary btn-full"
          onClick={() => onSelect(project.id)}
        >
          View details
        </button>
      </div>
    </article>
  );
}
