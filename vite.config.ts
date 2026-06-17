import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

const tsconfigRaw = {
  compilerOptions: {
    target: 'ES2022' as const,
    useDefineForClassFields: false,
    jsx: 'react-jsx' as const,
  },
};

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    esbuild: {
      tsconfigRaw,
    },
    optimizeDeps: {
      esbuildOptions: {
        tsconfigRaw,
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
