# LocalHost — Personal Deployment Dashboard

A local-only deployment dashboard for your own Vite and MERN projects.

## Project Structure

- `deploy-dashboard/` — React + Vite frontend dashboard
- `server/` — Node.js + Express API bound to `127.0.0.1:4000` with SQLite (`server/platform.db`)

## Setup & Run (Windows PowerShell)

You need **two terminals**: one for the local API and one for the frontend dashboard.

### 1. Start the Platform API

```powershell
cd server
npm.cmd install
npm.cmd run dev
```

The API will listen at `http://127.0.0.1:4000`.

### 2. Start the Frontend Dashboard

In a second PowerShell terminal:

```powershell
cd deploy-dashboard
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173/`).
