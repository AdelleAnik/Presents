import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { photo } from './server/photos.mjs';
import express from 'express';
import { createRequire } from 'node:module';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'local-product-import',
      configureServer(server) {
        const app = express();
        const setupProxy = createRequire(import.meta.url)('./server/setupProxy.cjs');
        setupProxy(app);
        const env = loadEnv(server.config.mode, server.config.envDir, ['CLOUDINARY_', 'REACT_APP_HASURA_URL']);
        app.all('/api/photo', express.raw({ type: 'image/jpeg', limit: '2mb' }), async (req, res) => {
          if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host)) return res.sendStatus(403);
          try {
            const request = new Request('http://' + req.headers.host + req.originalUrl, {
              method: req.method, headers: req.headers, body: req.method === 'POST' ? req.body : undefined,
            });
            const response = await photo(request, env);
            res.status(response.status).set(Object.fromEntries(response.headers)).end(Buffer.from(await response.arrayBuffer()));
          } catch {
            res.sendStatus(502);
          }
        });
        server.middlewares.use(app);
      },
    },
  ],
  envPrefix: ['REACT_APP_CLERK_PUBLISHABLE_KEY', 'REACT_APP_HASURA_URL'],
  server: { port: 3000, strictPort: true },
  build: { outDir: 'build' },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.js'],
    include: ['src/**/*.test.{js,jsx}'],
  },
});
