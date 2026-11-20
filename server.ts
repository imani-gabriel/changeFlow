import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { initializeDatabase } from './server/config/database.ts';
import apiRoutes from './server/routes/api.routes.ts';
import { AppError } from './server/utils/errors.ts';

async function bootstrap() {
  initializeDatabase();

  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  app.use(express.json());

  // Routes API RESTful
  app.use('/api', apiRoutes);

  // Gestionnaire d'erreurs API structuré
  app.use('/api', (err: Error, _req: Request, res: Response, _next: NextFunction) => {
    const status = err instanceof AppError ? err.statusCode : 500;
    const message = err.message || 'Erreur interne du serveur';
    res.status(status).json({ error: message });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Application non compilée. Exécutez npm run build.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Serveur ChangeFlow démarré sur http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Échec du démarrage du serveur:', err);
  process.exit(1);
});
