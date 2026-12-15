import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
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
