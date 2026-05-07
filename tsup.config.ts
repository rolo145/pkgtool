import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  bundle: true,
  banner: { js: '#!/usr/bin/env node' },
  outDir: 'dist',
  clean: true,
});
