import { execa } from 'execa';
import type { Package } from './types.js';

export async function runRemove(pkg: Package): Promise<void> {
  const cmds: Record<string, string[]> = {
    brew: ['brew', 'uninstall', pkg.name],
    npm:  ['npm', 'uninstall', '-g', pkg.name],
    pip:  ['pip3', 'uninstall', '-y', pkg.name],
  };
  const [cmd, ...args] = cmds[pkg.manager]!;
  await execa(cmd!, args);
}

export async function runUpdate(pkg: Package): Promise<void> {
  const cmds: Record<string, string[]> = {
    brew: ['brew', 'upgrade', pkg.name],
    npm:  ['npm', 'update', '-g', pkg.name],
    pip:  ['pip3', 'install', '--upgrade', pkg.name],
  };
  const [cmd, ...args] = cmds[pkg.manager]!;
  await execa(cmd!, args);
}
