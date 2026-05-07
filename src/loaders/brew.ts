import { execa } from 'execa';
import type { Package } from '../types.js';
import { BrewOutdatedSchema } from '../types.js';

function parseBrewList(stdout: string): Map<string, string> {
  const result = new Map<string, string>();
  for (const line of stdout.split('\n')) {
    const tokens = line.trim().split(/\s+/);
    if (tokens.length >= 2) {
      // Multiple versions (e.g. ca-certificates 2025-12-02 2026-03-19): use last token
      result.set(tokens[0]!, tokens[tokens.length - 1]!);
    }
  }
  return result;
}

function parseBrewOutdated(stdout: string): Map<string, string> {
  const data = BrewOutdatedSchema.parse(JSON.parse(stdout));
  return new Map(data.formulae.map(({ name, current_version }) => [name, current_version]));
}

export async function loadBrew(): Promise<Package[]> {
  const [listResult, outdatedResult] = await Promise.all([
    // brew list exits with code 1 on some systems due to a Homebrew Ruby bug, stdout is still valid
    execa('brew', ['list', '--versions'], { reject: false }),
    execa('brew', ['outdated', '--json']),
  ]);
  const list = parseBrewList(listResult.stdout);
  const outdated = parseBrewOutdated(outdatedResult.stdout);
  return Array.from(list.entries()).map(([name, version]) => {
    const latestVersion = outdated.get(name);
    return { name, version, latestVersion, manager: 'brew' as const, outdated: latestVersion !== undefined };
  });
}
