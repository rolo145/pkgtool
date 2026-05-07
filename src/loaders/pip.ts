import { execa } from 'execa';
import type { Package } from '../types.js';
import { PipListSchema, PipOutdatedSchema } from '../types.js';

export async function loadPip(): Promise<Package[]> {
  const [listResult, outdatedResult] = await Promise.all([
    execa('pip3', ['list', '--format=json']),
    execa('pip3', ['list', '--outdated', '--format=json']),
  ]);

  const list = PipListSchema.parse(JSON.parse(listResult.stdout));
  const outdatedList = PipOutdatedSchema.parse(JSON.parse(outdatedResult.stdout));
  const outdated = new Map(outdatedList.map(({ name, latest_version }) => [name, latest_version]));

  type PipMeta = { description?: string; homepage?: string; license?: string };
  const metaMap = new Map<string, PipMeta>();
  if (list.length > 0) {
    try {
      const showResult = await execa('pip3', ['show', ...list.map(p => p.name)]);
      for (const block of showResult.stdout.split(/\n---\n/)) {
        const nameMatch = /^Name:\s*(.+)$/m.exec(block);
        if (!nameMatch?.[1]) continue;
        const pkgName = nameMatch[1].trim();
        const summaryMatch = /^Summary:\s*(.+)$/m.exec(block);
        const homeMatch = /^Home-page:\s*(.+)$/m.exec(block);
        const licenseMatch = /^License:\s*(.+)$/m.exec(block);
        metaMap.set(pkgName, {
          description: summaryMatch?.[1]?.trim(),
          homepage: homeMatch?.[1]?.trim() || undefined,
          license: licenseMatch?.[1]?.trim() || undefined,
        });
      }
    } catch { /* pip show failed, proceed without metadata */ }
  }

  return list.map(({ name, version }) => {
    const latestVersion = outdated.get(name);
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
}
