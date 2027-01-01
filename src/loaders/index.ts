import { loadBrew } from './brew.js';
import { loadNpm } from './npm.js';
import { loadPip } from './pip.js';
import { describeProblem } from '../problems.js';
import type { Package } from '../types.js';

export interface LoadResult {
  packages: Package[];
  /** What the list is missing, a line per manager. */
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

  for (const [result, name, command] of [
    [brewResult, 'brew', 'brew'],
    [npmResult, 'npm', 'npm'],
    [pipResult, 'pip', 'pip3'],
  ] as const) {
    if (result.status === 'fulfilled') {
      packages.push(...result.value.packages);
      if (result.value.warning) errors.push(`${name}: ${result.value.warning}`);
    } else {
      errors.push(`${name}: not loaded (${describeProblem(result.reason, command)})`);
    }
  }

  return { packages, errors };
}
