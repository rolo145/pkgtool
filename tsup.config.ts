import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'node',
  external: ['@inquirer/prompts', '@inquirer/core', 'chalk', 'cli-table3', 'execa', 'zod'],
  banner: { js: '#!/usr/bin/env node' },
  outDir: 'dist',
  clean: true,
});
