import { defineConfig } from 'vite';

// Run from the repo root (npm scripts). No React plugin: Vite compiles TSX itself using tsconfig's "jsx": "react-jsx".
export default defineConfig({
  root: 'studio/ui',
  build: { outDir: 'dist', emptyOutDir: true },
  server: {
    fs: { allow: ['../..'] }, // the player imports ../../src/Short.tsx
    proxy: { '/api': 'http://127.0.0.1:4321', '/media': 'http://127.0.0.1:4321' },
  },
});
