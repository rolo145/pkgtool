import { readFile } from 'fs/promises';
import { join } from 'path';
import { execa } from 'execa';
import type { LoadedPackages } from '../types.js';
import { NpmListSchema, NpmOutdatedSchema } from '../types.js';
import { describeUnknownUpdates, toWebAddress } from '../problems.js';

/** New versions by name. */
async function loadOutdated(): Promise<Map<string, string>> {
  // npm outdated exits with code 1 when packages ARE outdated — use reject:false
  const result = await execa('npm', ['outdated', '-g', '--json'], { reject: false });
  const data: unknown = JSON.parse(result.stdout?.trim() || '{}');
  const parsed = NpmOutdatedSchema.safeParse(data);
  // Without a connection it also exits with code 1, and prints { error: { code, summary } }
  if (!parsed.success) throw result.stderr ? result : parsed.error;
  return new Map(Object.entries(parsed.data).map(([name, { latest }]) => [name, latest]));
}

export async function loadNpm(): Promise<LoadedPackages> {
  const [[listResult, prefixResult], [outdatedResult]] = await Promise.all([
    Promise.all([
      execa('npm', ['list', '-g', '--depth=0', '--json']),
      execa('npm', ['prefix', '-g']),
    ]),
    Promise.allSettled([loadOutdated()]),
  ]);

  const listData = NpmListSchema.parse(JSON.parse(listResult.stdout));
  const prefix = prefixResult.stdout.trim();

  const outdated = outdatedResult.status === 'fulfilled' ? outdatedResult.value : undefined;

  type PkgMeta = { description?: string; homepage?: string; license?: string | { type: string } };
  const metaMap = new Map<string, PkgMeta>();
  await Promise.all(
    Object.keys(listData.dependencies).map(async (name) => {
      try {
        const raw = await readFile(join(prefix, 'lib', 'node_modules', name, 'package.json'), 'utf8');
        metaMap.set(name, JSON.parse(raw) as PkgMeta);
      } catch { /* no package.json */ }
    })
  );

  const packages = Object.entries(listData.dependencies).map(([name, { version }]) => {
    const latestVersion = outdated?.get(name);
    const meta = metaMap.get(name);
    const license = typeof meta?.license === 'string' ? meta.license
      : meta?.license?.type;
    return {
      name,
      version,
      latestVersion,
      manager: 'npm' as const,
      outdated: latestVersion !== undefined,
      description: meta?.description,
      homepage: toWebAddress(meta?.homepage),
      license,
    };
  });

  return {
    packages,
    warning: outdatedResult.status === 'rejected' ? describeUnknownUpdates(outdatedResult.reason, 'npm') : undefined,
  };
}
