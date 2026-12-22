const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]', err);
});
process.on('unhandledRejection', (reason) => {
  console.error('[UNHANDLED REJECTION]', reason);
});

const apiRoutes = require('./routes/api');
const { ROOT_DIR } = require('./utils/paths');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static fonts directory
const fontsDir = path.join(ROOT_DIR, 'fonts');
if (fs.existsSync(fontsDir)) {
  app.use('/fonts', express.static(fontsDir));
}

// API Routes
app.use('/api', apiRoutes);

// Automatic Startup Tasks: Idempotent legacy jobs bulk-import and 30-day trash auto-purge
const { importLegacyJobs, purgeOldTrash } = require('./modules/projects/projectManager');
try {
  const imported = importLegacyJobs();
  if (imported.length > 0) {
    console.log(`[Startup] Bulk-imported ${imported.length} legacy job(s) into projects.`);
  }
  const purged = purgeOldTrash(30);
  if (purged > 0) {
    console.log(`[Startup] Auto-purged ${purged} trash item(s) older than 30 days.`);
  }
} catch (startupErr) {
  console.warn('[Startup] Warning running background project maintenance:', startupErr.message);
}

// Serve frontend build if present
const clientDistPath = path.join(ROOT_DIR, 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
} else {
  // If client hasn't been built yet, show a helpful message
  app.get('/', (req, res) => {
    res.send(`
      <!DOCTYPE html>
      <html>
        <head><title>CaptionLab</title><style>body{font-family:sans-serif;padding:40px;background:#0f172a;color:#f8fafc;}</style></head>
        <body>
          <h1>CaptionLab Server Active</h1>
          <p>API is running at <code>http://localhost:${PORT}/api</code></p>
          <p>Please build the client (<code>cd client && npm run build</code>) or run the client dev server (<code>cd client && npm run dev</code>).</p>
        </body>
      </html>
    `);
  });
}

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log('====================================================');
  console.log(`CaptionLab is running at: http://localhost:${PORT}`);
  console.log('====================================================');
});
