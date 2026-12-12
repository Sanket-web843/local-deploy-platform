export function EmptyState({ onAddClick }) {
  return (
    <section className="empty-state" aria-label="No projects">
      <div className="empty-icon" aria-hidden="true">📦</div>
      <h2>No projects yet</h2>
      <p>
        Add a local Vite or MERN project to save it to your local SQLite
        database.
      </p>
      <div className="empty-actions">
        <button type="button" className="btn btn-primary" onClick={onAddClick}>
          Add your first project
        </button>
      </div>
    </section>
  );
}
