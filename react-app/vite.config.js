import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Backend (backend/server.js) ni standart porti 5500.
const BACKEND = process.env.BACKEND_URL || 'http://localhost:5500';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: BACKEND, changeOrigin: true },
      '/uploads': { target: BACKEND, changeOrigin: true }
    }
  }
});
