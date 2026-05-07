import { execa } from 'execa';
import type { Package } from '../types.js';
import { NpmListSchema, NpmOutdatedSchema } from '../types.js';

export async function loadNpm(): Promise<Package[]> {
  const [listResult, outdatedResult] = await Promise.all([
    execa('npm', ['list', '-g', '--depth=0', '--json']),
    // npm outdated exits with code 1 when packages ARE outdated — use reject:false
    execa('npm', ['outdated', '-g', '--json'], { reject: false }),
  ]);

  const listData = NpmListSchema.parse(JSON.parse(listResult.stdout));
  const outdatedData = NpmOutdatedSchema.parse(JSON.parse(outdatedResult.stdout?.trim() || '{}'));

  const outdated = new Map(Object.entries(outdatedData).map(([name, { latest }]) => [name, latest]));

  return Object.entries(listData.dependencies).map(([name, { version }]) => {
    const latestVersion = outdated.get(name);
    return { name, version, latestVersion, manager: 'npm' as const, outdated: latestVersion !== undefined };
  });
}
