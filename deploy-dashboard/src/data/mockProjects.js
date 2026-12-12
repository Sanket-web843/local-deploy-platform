// MOCK DATA ONLY — Phase 1
// In Phase 2, this will be replaced by data fetched from the Express + SQLite API.

export const SAMPLE_PROJECTS = [
  {
    id: 'proj-1',
    name: 'portfolio-site',
    localPath: 'C:/Users/HP/Projects/portfolio-site',
    appType: 'Vite',
    status: 'Ready',
    lastDeployedAt: '2026-12-10 14:22',
    deployments: [
      {
        id: 'dep-103',
        version: 'v3',
        status: 'Ready',
        timestamp: '2026-12-10 14:22',
        duration: '4.2s',
        logs: [
          '[mock] Running build command: npm run build',
          '[mock] vite v8.4.0 building for production...',
          '[mock] transforming...',
          '[mock] ✓ 42 modules transformed.',
          '[mock] dist/index.html                  0.46 kB │ gzip: 0.30 kB',
          '[mock] dist/assets/index-B8k2a.js      148.12 kB │ gzip: 47.80 kB',
          '[mock] ✓ built in 4.2s',
          '[mock] Note: Real local serving will be added in Phase 3.',
        ],
      },
      {
        id: 'dep-102',
        version: 'v2',
        status: 'Failed',
        timestamp: '2026-12-09 18:05',
        duration: '1.8s',
        logs: [
          '[mock] Running build command: npm run build',
          '[mock] error during build:',
          '[mock] Could not resolve "./components/MissingHeader" from "src/App.jsx"',
        ],
      },
    ],
  },
  {
    id: 'proj-2',
    name: 'notes-mern-app',
    localPath: 'C:/Users/HP/Projects/notes-mern-app',
    appType: 'MERN',
    status: 'Not Deployed',
    lastDeployedAt: 'Never',
    deployments: [],
  },
];
