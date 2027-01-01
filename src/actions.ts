import { execa } from 'execa';
import type { Package } from './types.js';

const MANAGED_PYTHON =
  'pip changed nothing. This Python comes from Homebrew or another package manager, '
  + 'which does not let pip change its packages. Use pip in a virtual environment instead.';

async function run([command, ...args]: string[]): Promise<void> {
  try {
    await execa(command!, args);
  } catch (error) {
    if (/externally-managed-environment/.test((error as { stderr?: string }).stderr ?? '')) {
      throw new Error(MANAGED_PYTHON);
    }
    throw error;
  }
}

/**
 * Homebrew's own name for the package, with its tap, and always the kind: without it, brew takes
 * an app of the same name once the formula is gone.
 */
const brewArgs = (pkg: Package) => [pkg.isCask ? '--cask' : '--formula', pkg.fullName ?? pkg.name];

export async function runRemove(pkg: Package): Promise<void> {
  const cmds: Record<string, string[]> = {
    brew: ['brew', 'uninstall', ...brewArgs(pkg)],
    npm:  ['npm', 'uninstall', '-g', pkg.name],
    pip:  ['pip3', 'uninstall', '-y', pkg.name],
  };
  await run(cmds[pkg.manager]!);
}

export async function runUpdate(pkg: Package): Promise<void> {
  const cmds: Record<string, string[]> = {
    brew: ['brew', 'upgrade', ...brewArgs(pkg)],
    npm:  ['npm', 'update', '-g', pkg.name],
    pip:  ['pip3', 'install', '--upgrade', pkg.name],
  };
  await run(cmds[pkg.manager]!);
}
