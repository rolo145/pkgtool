import { readFile } from 'fs/promises';
import { join } from 'path';
import { execa } from 'execa';
import type { Package } from '../types.js';
import { NpmListSchema, NpmOutdatedSchema } from '../types.js';

export async function loadNpm(): Promise<Package[]> {
  const [listResult, outdatedResult, prefixResult] = await Promise.all([
    execa('npm', ['list', '-g', '--depth=0', '--json']),
    // npm outdated exits with code 1 when packages ARE outdated — use reject:false
    execa('npm', ['outdated', '-g', '--json'], { reject: false }),
    execa('npm', ['prefix', '-g']),
  ]);

  const listData = NpmListSchema.parse(JSON.parse(listResult.stdout));
  const outdatedData = NpmOutdatedSchema.parse(JSON.parse(outdatedResult.stdout?.trim() || '{}'));
  const prefix = prefixResult.stdout.trim();

  const outdated = new Map(Object.entries(outdatedData).map(([name, { latest }]) => [name, latest]));

  // Read descriptions from each package's package.json in global node_modules
  const descMap = new Map<string, string>();
  await Promise.all(
    Object.keys(listData.dependencies).map(async (name) => {
      try {
        const raw = await readFile(join(prefix, 'lib', 'node_modules', name, 'package.json'), 'utf8');
        const pkg = JSON.parse(raw) as { description?: string };
        if (pkg.description) descMap.set(name, pkg.description);
      } catch { /* no package.json or no description */ }
    })
  );

  return Object.entries(listData.dependencies).map(([name, { version }]) => {
    const latestVersion = outdated.get(name);
    return {
      name,
      version,
      latestVersion,
      manager: 'npm' as const,
      outdated: latestVersion !== undefined,
      description: descMap.get(name),
    };
  });
}
