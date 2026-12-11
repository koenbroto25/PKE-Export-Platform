import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Vercel injects Environment Variables into process.env; loadEnv returns file-loaded values only.
  // Merge both sources so Preview build flags are honored by custom build-time plugins.
  const persistentAuthUat = process.env.VITE_PKE_PERSISTENT_AUTH_UAT ?? env.VITE_PKE_PERSISTENT_AUTH_UAT;
  const manualTrial = env.VITE_PKE_MANUAL_TRIAL_MODE === 'true';
  // Fail closed: Manual Trial only accepts an explicitly supplied loopback HTTP API origin.
  let manualTrialTarget = 'http://127.0.0.1:3000';
  if (manualTrial && env.PKE_MANUAL_TRIAL_API_ORIGIN) {
    try {
      const parsed = new URL(env.PKE_MANUAL_TRIAL_API_ORIGIN);
      if (parsed.protocol === 'http:' && parsed.hostname === '127.0.0.1' && parsed.port && parsed.pathname === '/' && !parsed.search && !parsed.hash) manualTrialTarget = parsed.origin;
    } catch { /* fail closed to the default loopback API */ }
  }
  const apiTarget = manualTrial ? manualTrialTarget : (env.PKE_API_ORIGIN || 'http://127.0.0.1:3000');
  return {
    plugins: [
      react(),
      {
        name: 'pke-hide-manifest-on-protected-auth-uat-preview',
        transformIndexHtml(html) {
          // Vercel SSO redirects protected Preview manifest requests to vercel.com,
          // which browsers reject as cross-origin. Keep the PWA manifest on other targets.
          if (persistentAuthUat !== 'true') return html;
          return html.replace(/\s*<link rel="manifest" href="\/manifest\.webmanifest"\s*\/>\s*/i, '\n');
        },
      },
    ],
    server: {
      host: '127.0.0.1',
      port: 3001,
      strictPort: true,
      proxy: {
        '/api/v1': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      emptyOutDir: true,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('/node_modules/@neondatabase/')) return 'vendor-neon-auth';
            if (id.includes('/node_modules/lucide-react/')) return 'vendor-icons';
            if (id.includes('/node_modules/zod/')) return 'vendor-validation';
            if (/\/node_modules\/(react|react-dom|react-router|react-router-dom)\//.test(id)) return 'vendor-react';
          },
        },
      },
    },
  };
});
