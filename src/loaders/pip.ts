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

  // Fetch descriptions for all packages in one pip show call
  const descMap = new Map<string, string>();
  if (list.length > 0) {
    try {
      const showResult = await execa('pip3', ['show', ...list.map(p => p.name)]);
      for (const block of showResult.stdout.split(/\n---\n/)) {
        const nameMatch = /^Name:\s*(.+)$/m.exec(block);
        const summaryMatch = /^Summary:\s*(.+)$/m.exec(block);
        if (nameMatch?.[1] && summaryMatch?.[1]) {
          descMap.set(nameMatch[1].trim(), summaryMatch[1].trim());
        }
      }
    } catch { /* pip show failed, proceed without descriptions */ }
  }

  return list.map(({ name, version }) => {
    const latestVersion = outdated.get(name);
    return {
      name,
      version,
      latestVersion,
      manager: 'pip' as const,
      outdated: latestVersion !== undefined,
      description: descMap.get(name),
    };
  });
}
