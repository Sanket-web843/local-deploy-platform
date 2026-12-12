import { useEffect, useState } from 'react';
import {
  createProject,
  deleteProject,
  fetchProjects,
  updateProject,
} from './api/projectsApi';
import { Sidebar } from './components/Sidebar';
import { EmptyState } from './components/EmptyState';
import { ProjectCard } from './components/ProjectCard';
import { AddProjectForm } from './components/AddProjectForm';
import { ProjectDetail } from './components/ProjectDetail';
import { AboutPage } from './components/AboutPage';
import './App.css';

export default function App() {
  const [projects, setProjects] = useState([]);
  const [activeView, setActiveView] = useState('projects');
  const [selectedProjectId, setSelectedProjectId] = useState(null);
  const [editingProject, setEditingProject] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const selectedProject = projects.find((p) => p.id === selectedProjectId);

  async function loadProjects() {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const data = await fetchProjects();
      setProjects(data);
    } catch (err) {
      setErrorMessage(
        err.message ||
          'Could not connect to the local API (http://127.0.0.1:4000).'
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    let ignore = false;
    fetchProjects()
      .then((data) => {
        if (!ignore) {
          setProjects(data);
        }
      })
      .catch((err) => {
        if (!ignore) {
          setErrorMessage(
            err.message ||
              'Could not connect to the local API (http://127.0.0.1:4000).'
          );
        }
      })
      .finally(() => {
        if (!ignore) {
          setIsLoading(false);
        }
      });
    return () => {
      ignore = true;
    };
  }, []);

  function handleNavigate(view) {
    setErrorMessage('');
    setSuccessMessage('');
    if (view === 'add') {
      setEditingProject(null);
    }
    setActiveView(view);
  }

  async function handleSaveProject(formData) {
    setIsSaving(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      if (editingProject) {
        const updated = await updateProject(editingProject.id, formData);
        setProjects((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        );
        setSelectedProjectId(updated.id);
        setEditingProject(null);
        setActiveView('detail');
        setSuccessMessage(`Updated "${updated.name}".`);
      } else {
        const created = await createProject(formData);
        setProjects((prev) => [created, ...prev]);
        setActiveView('projects');
        setSuccessMessage(`Added "${created.name}".`);
      }
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeleteProject(id) {
    setIsDeleting(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      await deleteProject(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      setSelectedProjectId(null);
      setActiveView('projects');
      setSuccessMessage('Project removed.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to remove project.');
    } finally {
      setIsDeleting(false);
    }
  }

  function handleSelectProject(id) {
    setErrorMessage('');
    setSuccessMessage('');
    setSelectedProjectId(id);
    setActiveView('detail');
  }

  function handleStartEdit(project) {
    setErrorMessage('');
    setSuccessMessage('');
    setEditingProject(project);
    setActiveView('add');
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeView={activeView}
        onNavigate={handleNavigate}
        projectCount={projects.length}
      />

      <main className="main-content">
        {successMessage && (
          <div className="banner banner-success" role="status">
            <span>{successMessage}</span>
            <button
              type="button"
              className="banner-close"
              onClick={() => setSuccessMessage('')}
              aria-label="Dismiss message"
            >
              ×
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="banner banner-error" role="alert">
            <span>{errorMessage}</span>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={loadProjects}
            >
              Retry
            </button>
          </div>
        )}

        {activeView === 'projects' && (
          <>
            <header className="page-header">
              <div>
                <h1>Projects</h1>
                <p className="page-subtitle">
                  Your local Vite and MERN projects (stored in SQLite)
                </p>
              </div>
              {projects.length > 0 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleNavigate('add')}
                >
                  + Add Project
                </button>
              )}
            </header>

            {isLoading ? (
              <div className="panel" aria-busy="true">
                Loading projects...
              </div>
            ) : projects.length === 0 ? (
              <EmptyState onAddClick={() => handleNavigate('add')} />
            ) : (
              <section className="project-grid" aria-label="Project list">
                {projects.map((project) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    onSelect={handleSelectProject}
                  />
                ))}
              </section>
            )}
          </>
        )}

        {activeView === 'add' && (
          <AddProjectForm
            initialProject={editingProject}
            onSave={handleSaveProject}
            onCancel={() =>
              handleNavigate(editingProject ? 'detail' : 'projects')
            }
            isSaving={isSaving}
          />
        )}

        {activeView === 'detail' && selectedProject && (
          <ProjectDetail
            project={selectedProject}
            onBack={() => handleNavigate('projects')}
            onEdit={handleStartEdit}
            onDelete={handleDeleteProject}
            onProjectUpdated={(updated) =>
              setProjects((prev) =>
                prev.map((p) => (p.id === updated.id ? updated : p))
              )
            }
            isDeleting={isDeleting}
          />
        )}

        {activeView === 'about' && <AboutPage />}
      </main>
    </div>
  );
}
