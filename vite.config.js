import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // pdf.js and its worker are lazy-loaded on first file preview, so their size doesn't affect first paint.
    chunkSizeWarningLimit: 1300,
    rollupOptions: {
      output: {
        // Split stable vendor code out of the app bundle so it caches separately and the main chunk stays small.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
