import { defineConfig } from 'vite';

// Everything is bundled locally: no CDN, no web fonts, no external calls.
// base './' keeps asset paths relative so the build can be loaded by a kiosk shell (Electron/Tauri) later.
export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
  },
});
