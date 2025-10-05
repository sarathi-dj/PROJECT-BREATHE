import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        // Proxy OpenAQ requests during development to avoid CORS and to keep the API key server-side
        proxy: {
          '/api/openaq': {
            target: 'https://api.openaq.org',
            changeOrigin: true,
            secure: true,
            rewrite: (path) => path.replace(/^\/api\/openaq/, ''),
            configure: (proxy) => {
              const openaqKey = env.VITE_OPENAQ_API_KEY || env.REACT_APP_OPENAQ_API_KEY || env.OPENAQ_API_KEY;
              if (openaqKey) {
                proxy.on('proxyReq', (proxyReq) => {
                  try {
                    proxyReq.setHeader('X-API-Key', openaqKey);
                  } catch (e) {
                    // ignore header set errors
                  }
                });
              }
            }
          }
        },
      },
      plugins: [react()],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
