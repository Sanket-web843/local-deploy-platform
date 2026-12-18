import { useState } from 'react';

export function AddProjectForm({ initialProject, onSave, onCancel, isSaving }) {
  const isEditing = Boolean(initialProject);
  const [name, setName] = useState(initialProject?.name || '');
  const [localPath, setLocalPath] = useState(initialProject?.localPath || '');
  const [appType, setAppType] = useState(initialProject?.appType || 'Vite');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedPath = localPath.trim();

    if (!trimmedName) {
      setError('Please enter a project name.');
      return;
    }
    if (!trimmedPath) {
      setError('Please enter a local folder path.');
      return;
    }

    setError('');
    try {
      await onSave({
        name: trimmedName,
        localPath: trimmedPath,
        appType,
      });
    } catch (err) {
      setError(err.message || 'Failed to save project.');
    }
  }

  return (
    <section className="panel" aria-labelledby="project-form-heading">
      <div className="panel-header">
        <h2 id="project-form-heading">
          {isEditing ? 'Edit Project' : 'Add Project'}
        </h2>
        <p className="panel-subtitle">
          Saved to your local SQLite database. Builds and deployments will be
          added in Phase 3.
        </p>
      </div>

      <form className="form" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}

        <div className="form-group">
          <label htmlFor="project-name">Project name</label>
          <input
            id="project-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. my-vite-portfolio"
            disabled={isSaving}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="local-path">Local folder path</label>
          <input
            id="local-path"
            type="text"
            value={localPath}
            onChange={(e) => setLocalPath(e.target.value)}
            placeholder="e.g. C:/Users/HP/Projects/my-vite-portfolio"
            disabled={isSaving}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="app-type">App type</label>
          <select
            id="app-type"
            value={appType}
            onChange={(e) => setAppType(e.target.value)}
            disabled={isSaving}
          >
            <option value="Vite">Vite (Frontend)</option>
            <option value="Static">HTML / CSS / JS (Static)</option>
            <option value="Python">Python (Flask / FastAPI / Django)</option>
            <option value="Java">Java (Maven / Gradle / JAR)</option>
            <option value="MERN">MERN (Frontend + Express)</option>
          </select>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving
              ? 'Saving...'
              : isEditing
                ? 'Save Changes'
                : 'Add Project'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={isSaving}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
