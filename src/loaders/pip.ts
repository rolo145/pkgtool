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

  return list.map(({ name, version }) => {
    const latestVersion = outdated.get(name);
    return { name, version, latestVersion, manager: 'pip' as const, outdated: latestVersion !== undefined };
  });
}
