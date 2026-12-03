import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Dev proxy for the project API: the browser only ever talks to this dev server, so the
 * SameSite=Strict session cookie is first-party and no CORS preflight is involved.
 */
const apiProxy = (env) => {
  if (!env.API_PROXY_TARGET) return undefined;
  return {
    '/api': {
      target: env.API_PROXY_TARGET,
      changeOrigin: true,
      secure: true,
      headers: {
        'X-Tunnel-Skip-AntiPhishing-Page': 'true',
        // A private dev tunnel answers 401 (`www-authenticate: tunnel`) unless the request
        // carries a connect token: `devtunnel token <tunnel-id> --scopes connect`.
        ...(env.API_PROXY_TUNNEL_TOKEN && {
          'X-Tunnel-Authorization': `tunnel ${env.API_PROXY_TUNNEL_TOKEN}`,
        }),
      },
      configure: (proxy) => {
        proxy.on('proxyReq', (proxyReq) => {
          // Present an origin the API allows (CORS_ORIGINS) instead of this dev port.
          if (env.API_PROXY_ORIGIN) proxyReq.setHeader('origin', env.API_PROXY_ORIGIN);
        });
      },
    },
  };
};

/**
 * Dev-only: echoes POST /__api-debug/* back as JSON, so the API inspector's decrypted
 * request/response show up as readable entries in the browser's Network tab.
 */
const apiDebugMirror = () => ({
  name: 'api-debug-mirror',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__api-debug', (req, res) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body || '{}');
      });
    });
  },
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), apiDebugMirror()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5178,
    strictPort: true,
    open: false,
    proxy: apiProxy(loadEnv(mode, process.cwd(), '')),
  },
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          redux: ['@reduxjs/toolkit', 'react-redux'],
          forms: ['formik', 'yup'],
          charts: ['recharts'],
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    testTimeout: 20000,
    setupFiles: ['./src/test/setupTests.js'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{js,jsx}'],
      exclude: ['src/mocks/**', 'src/test/**', 'src/main.jsx'],
    },
  },
}));
