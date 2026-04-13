import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const terminateDevServer = () => ({
  configureServer(server: {
    middlewares: {
      use: (handler: (req: IncomingMessage, res: ServerResponse, next: () => void) => void) => void;
    };
    close: () => Promise<void>;
  }) {
    server.middlewares.use((req, res, next) => {
      if (req.url !== '/__terminate') {
        next();
        return;
      }

      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Method not allowed' }));
        return;
      }

      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: true }));

      setTimeout(async () => {
        await server.close();
        process.exit(0);
      }, 150);
    });
  },
});

export default defineConfig({
  plugins: [react(), terminateDevServer()],
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
