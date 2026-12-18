export function AboutPage() {
  return (
    <section className="detail-view" aria-labelledby="about-heading">
      <header className="page-header">
        <div>
          <h1 id="about-heading">About LocalHost</h1>
          <p className="page-subtitle">
            A simple, local-only deployment dashboard built as a college project
          </p>
        </div>
      </header>

      <div className="panel">
        <h3>Why This Was Made</h3>
        <p>
          LocalHost was built as a college project to understand how platforms
          like Netlify or Vercel work behind the scenes. Instead of deploying
          to the cloud, it lets you manage, build, and preview your own Vite,
          HTML/CSS/JS, Python, and Java projects right on your own computer.
        </p>
      </div>

      <div className="panel">
        <h3>How It Works</h3>
        <ul className="about-list">
          <li>
            <strong>Save your project:</strong> Add a project name, its local
            folder path, and its type (Vite, HTML/CSS/JS Static, Python, Java,
            or MERN). Everything is saved in a local SQLite database.
          </li>
          <li>
            <strong>Build &amp; version:</strong> When you click{' '}
            <strong>Deploy</strong>, the local Express API builds/copies your
            project into its own versioned folder (<code>v1</code>,{' '}
            <code>v2</code>, etc.)—running <code>npm run build</code> for
            Vite, copying static HTML/CSS/JS files, launching Python apps
            (including Streamlit, Flask, FastAPI, and Django), or compiling and
            running Java apps (Maven, Gradle, <code>javac</code>, or{' '}
            <code>.jar</code>).
          </li>
          <li>
            <strong>Serve locally:</strong> Each successful build can be opened
            at a local URL (<code>127.0.0.1</code>), and you can switch back to
            any previous working version from the deployment history.
          </li>
        </ul>
      </div>

      <div className="panel">
        <h3>What It Cannot Do</h3>
        <ul className="about-list">
          <li>
            <strong>Not public hosting:</strong> Everything is bound to{' '}
            <code>127.0.0.1</code> (your own computer). Other people on the
            internet cannot access your deployed apps.
          </li>
          <li>
            <strong>Not for untrusted code:</strong> It is meant only for your
            own projects that you control—not for running arbitrary or
            multi-user code.
          </li>
          <li>
            <strong>Features still coming:</strong> Git repository cloning
            (Phase 4) and Docker-based MERN backend execution (Phase 5) are not
            enabled yet.
          </li>
        </ul>
      </div>
    </section>
  );
}
