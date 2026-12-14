import { createRequire } from 'node:module';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const require = createRequire(import.meta.url);
const { fetchGarmentFromUrl } = require('./electron/extractGarment.cjs');

function garmentExtractorPlugin(): Plugin {
  const attachMiddleware = (middlewares: {
    use: (path: string, handler: (req: any, res: any, next: () => void) => void) => void;
  }) => {
    middlewares.use('/api/extract-garment', async (req, res, next) => {
      if (req.method !== 'GET') {
        next();
        return;
      }
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        const targetUrl = reqUrl.searchParams.get('url') || '';
        const result = await fetchGarmentFromUrl(targetUrl);
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.end(JSON.stringify(result));
      } catch (err) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(
          JSON.stringify({
            ok: false,
            error: err instanceof Error ? err.message : 'Server extraction error'
          })
        );
      }
    });
  };

  return {
    name: 'atelier-garment-extractor',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), garmentExtractorPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api/license': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/license/, '/api/v1')
      }
    },
    watch: {
      ignored: ['**/.agents/**', '**/dist-electron/**', '**/dist-android/**', '**/android/**', '**/ios/**', '**/初版app/**', '**/license-server/data/**', '**/license-worker/**']
    }
  }
});
