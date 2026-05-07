import { execa } from 'execa';
import type { Package } from '../types.js';
import { BrewInfoSchema, BrewOutdatedSchema } from '../types.js';

export async function loadBrew(): Promise<Package[]> {
  const [infoResult, outdatedResult] = await Promise.all([
    // reject:false because brew exits with code 1 on some systems due to a Ruby bug, stdout is still valid
    execa('brew', ['info', '--json=v1', '--installed'], { reject: false }),
    execa('brew', ['outdated', '--json']),
  ]);

  const infos = BrewInfoSchema.parse(JSON.parse(infoResult.stdout || '[]'));
  const outdatedData = BrewOutdatedSchema.parse(JSON.parse(outdatedResult.stdout));
  const outdatedMap = new Map(outdatedData.formulae.map(({ name, current_version }) => [name, current_version]));

  return infos
    .filter(f => f.installed.length > 0)
    .map(f => {
      // Use last installed version (handles multi-version formulae like ca-certificates)
      const last = f.installed[f.installed.length - 1];
      const version = last?.version ?? '';
      const latestVersion = outdatedMap.get(f.name);
      const installDate = last?.time
        ? new Date(last.time * 1000).toLocaleDateString()
        : undefined;
      return {
        name: f.name,
        version,
        latestVersion,
        manager: 'brew' as const,
        outdated: latestVersion !== undefined,
        description: f.desc ?? undefined,
        homepage: f.homepage ?? undefined,
        license: f.license ?? undefined,
        installDate,
      };
    });
}
