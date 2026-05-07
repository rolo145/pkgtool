import { loadBrew } from './brew.js';
import { loadNpm } from './npm.js';
import { loadPip } from './pip.js';
import type { Package } from '../types.js';

export interface LoadResult {
  packages: Package[];
  errors: string[];
}

export async function loadAll(): Promise<LoadResult> {
  const [brewResult, npmResult, pipResult] = await Promise.allSettled([
    loadBrew(),
    loadNpm(),
    loadPip(),
  ]);

  const packages: Package[] = [];
  const errors: string[] = [];

  for (const [result, name] of [
    [brewResult, 'brew'],
    [npmResult, 'npm'],
    [pipResult, 'pip'],
  ] as const) {
    if (result.status === 'fulfilled') {
      packages.push(...result.value);
    } else {
      errors.push(`${name}: ${(result.reason as Error).message}`);
    }
  }

  return { packages, errors };
}
