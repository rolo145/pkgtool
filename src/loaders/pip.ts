import { execa } from 'execa';
import type { LoadedPackages } from '../types.js';
import { PipListSchema, PipOutdatedSchema } from '../types.js';
import { describeUnknownUpdates, toWebAddress } from '../problems.js';

/** New versions by name. */
async function loadOutdated(): Promise<Map<string, string>> {
  const { stdout } = await execa('pip3', ['list', '--outdated', '--format=json']);
  const list = PipOutdatedSchema.parse(JSON.parse(stdout));
  return new Map(list.map(({ name, latest_version }) => [name, latest_version]));
}

/** One field of `pip3 show`. An empty one stays empty: the value never comes from the next line. */
function readField(block: string, field: string): string | undefined {
  return new RegExp(`^${field}:(.*)$`, 'm').exec(block)?.[1]?.trim() || undefined;
}

export async function loadPip(): Promise<LoadedPackages> {
  const [listResult, [outdatedResult]] = await Promise.all([
    execa('pip3', ['list', '--format=json']),
    Promise.allSettled([loadOutdated()]),
  ]);

  const list = PipListSchema.parse(JSON.parse(listResult.stdout));
  const outdated = outdatedResult.status === 'fulfilled' ? outdatedResult.value : undefined;

  type PipMeta = { description?: string; homepage?: string; license?: string };
  const metaMap = new Map<string, PipMeta>();
  if (list.length > 0) {
    try {
      const showResult = await execa('pip3', ['show', ...list.map(p => p.name)]);
      for (const block of showResult.stdout.split(/\n---\n/)) {
        const pkgName = readField(block, 'Name');
        if (!pkgName) continue;
        metaMap.set(pkgName, {
          description: readField(block, 'Summary'),
          homepage: toWebAddress(readField(block, 'Home-page')),
          license: readField(block, 'License'),
        });
      }
    } catch { /* pip show failed, proceed without metadata */ }
  }

  const packages = list.map(({ name, version }) => {
    const latestVersion = outdated?.get(name);
    const meta = metaMap.get(name);
    return {
      name,
      version,
      latestVersion,
      manager: 'pip' as const,
      outdated: latestVersion !== undefined,
      description: meta?.description,
      homepage: meta?.homepage,
      license: meta?.license,
    };
  });

  return {
    packages,
    warning: outdatedResult.status === 'rejected' ? describeUnknownUpdates(outdatedResult.reason, 'pip3') : undefined,
  };
}
