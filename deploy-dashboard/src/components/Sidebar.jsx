export function Sidebar({ activeView, onNavigate, projectCount }) {
  return (
    <aside className="sidebar" aria-label="Primary navigation">
      <div className="sidebar-brand">
        <span className="brand-mark" aria-hidden="true">H</span>
        <div>
          <div className="brand-title">LocalHost</div>
          <div className="brand-subtitle">Phase 1 · Mock UI</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <button
          type="button"
          className={`nav-item ${activeView === 'projects' || activeView === 'detail' ? 'active' : ''}`}
          onClick={() => onNavigate('projects')}
          aria-current={activeView === 'projects' ? 'page' : undefined}
        >
          <span>Projects</span>
          <span className="nav-count">{projectCount}</span>
        </button>

        <button
          type="button"
          className={`nav-item ${activeView === 'add' ? 'active' : ''}`}
          onClick={() => onNavigate('add')}
          aria-current={activeView === 'add' ? 'page' : undefined}
        >
          <span>+ Add Project</span>
        </button>

        <button
          type="button"
          className={`nav-item ${activeView === 'about' ? 'active' : ''}`}
          onClick={() => onNavigate('about')}
          aria-current={activeView === 'about' ? 'page' : undefined}
        >
          <span>About</span>
        </button>
      </nav>

      <div className="sidebar-footer">
        <p className="phase-note">
          <strong>Phase 1:</strong> UI &amp; mock data only. Real builds and API
          connections come in later phases.
        </p>
      </div>
    </aside>
  );
}
