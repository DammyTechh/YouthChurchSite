import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  build: {
    // hls.js is already loaded on demand by the live viewer and is the only
    // thing over the default limit, so the warning is just noise.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        /*
         * Keep the libraries in their own files. They change far less often
         * than our own code, so a returning visitor keeps them cached even
         * after we ship a new version of the site.
         */
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('hls.js')) return 'hls';
          if (id.includes('@supabase')) return 'supabase';
          if (id.includes('react-router')) return 'router';
          if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('scheduler')) {
            return 'react';
          }
        },
      },
    },
  },
});
