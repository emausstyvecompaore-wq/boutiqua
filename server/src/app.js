import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAuth } from './middleware/auth.js';
import { createAuthRouter } from './routes/auth.js';
import { createProductsRouter } from './routes/products.js';
import { createMovementsRouter } from './routes/movements.js';
import { createPartnersRouter } from './routes/partners.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { createSettingsRouter } from './routes/settings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, '../../client/dist');

export function createApp(db) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(db));

  const authGuard = requireAuth(db);
  app.use('/api', authGuard);
  app.use('/api', createProductsRouter(db));
  app.use('/api/movements', createMovementsRouter(db));
  app.use('/api', createPartnersRouter(db));
  app.use('/api/dashboard', createDashboardRouter(db));
  app.use('/api/settings', createSettingsRouter(db));

  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      return res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(err.status || 500).json({
      error: err.message || 'Erreur interne du serveur.',
    });
  });

  return app;
}
