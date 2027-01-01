import { execa } from 'execa';
import type { LoadedPackages, Package } from '../types.js';
import { BrewInfoSchema, BrewOutdatedSchema } from '../types.js';
import { describeUnknownUpdates, toWebAddress } from '../problems.js';

/** New versions by name. Formulae from a third-party tap are there under their full name. */
async function loadOutdated() {
  const { stdout } = await execa('brew', ['outdated', '--json']);
  const { formulae, casks } = BrewOutdatedSchema.parse(JSON.parse(stdout));
  const toMap = (entries: typeof formulae) => new Map(entries.map(({ name, current_version }) => [name, current_version]));
  return { formulae: toMap(formulae), casks: toMap(casks) };
}

const toDate = (seconds: number | null | undefined) =>
  seconds ? new Date(seconds * 1000).toLocaleDateString() : undefined;

export async function loadBrew(): Promise<LoadedPackages> {
  const [infoResult, outdatedResult] = await Promise.allSettled([
    // reject:false because brew exits with code 1 on some systems due to a Ruby bug, stdout is still valid
    execa('brew', ['info', '--json=v2', '--installed'], { reject: false }),
    loadOutdated(),
  ]);

  if (infoResult.status === 'rejected') throw infoResult.reason;
  // With reject:false a failure is returned, a missing brew included
  if (!infoResult.value.stdout) throw infoResult.value;
  const infos = BrewInfoSchema.parse(JSON.parse(infoResult.value.stdout));
  const outdated = outdatedResult.status === 'fulfilled' ? outdatedResult.value : undefined;

  const formulae = infos.formulae
    .filter(f => f.installed.length > 0)
    .map((f): Package => {
      // Use last installed version (handles multi-version formulae like ca-certificates)
      const last = f.installed[f.installed.length - 1];
      const latestVersion = outdated?.formulae.get(f.full_name);
      return {
        name: f.name,
        fullName: f.full_name,
        version: last?.version ?? '',
        latestVersion,
        manager: 'brew',
        outdated: latestVersion !== undefined,
        description: f.desc ?? undefined,
        homepage: toWebAddress(f.homepage),
        license: f.license ?? undefined,
        installDate: toDate(last?.time),
      };
    });

  const casks = infos.casks.map((c): Package => {
    const latestVersion = outdated?.casks.get(c.full_token) ?? outdated?.casks.get(c.token);
    return {
      name: c.token,
      fullName: c.full_token,
      isCask: true,
      version: c.installed ?? '',
      latestVersion,
      manager: 'brew',
      outdated: latestVersion !== undefined,
      description: c.desc ?? undefined,
      homepage: toWebAddress(c.homepage),
      installDate: toDate(c.installed_time),
    };
  });

  return {
    packages: [...formulae, ...casks],
    warning: outdatedResult.status === 'rejected' ? describeUnknownUpdates(outdatedResult.reason, 'brew') : undefined,
  };
}
