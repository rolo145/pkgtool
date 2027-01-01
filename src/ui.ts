import chalk from 'chalk';
import Table from 'cli-table3';
import { select, confirm, Separator } from '@inquirer/prompts';
import { ExitPromptError } from '@inquirer/core';
import type { Package, ManagerName } from './types.js';
import { execa } from 'execa';
import { runRemove, runUpdate } from './actions.js';
import { loadAll } from './loaders/index.js';
import { describeProblem } from './problems.js';

type Filter = 'all' | ManagerName;

const BADGE: Record<ManagerName, string> = {
  brew: chalk.yellow('[brew]'),
  npm:  chalk.red('[npm] '),
  pip:  chalk.blue('[pip] '),
};

function formatPackageChoice(pkg: Package): string {
  const badge = BADGE[pkg.manager];
  const name = pkg.name.padEnd(32);
  const ver = pkg.version.padEnd(12);
  const update = pkg.latestVersion ? chalk.dim(`→ ${pkg.latestVersion}`) : '';
  return `${badge} ${name} ${ver} ${update}`;
}

function renderHeader(packages: Package[], errors: string[], filter: Filter, outdatedOnly: boolean): void {
  const visible = applyFilter(packages, filter, outdatedOnly);
  const table = new Table({
    head: [chalk.bold('pkgtool'), chalk.bold(`${visible.length} packages`)],
    style: { head: [], border: [] },
  });
  table.push([
    `filter: ${chalk.cyan(filter)}`,
    `outdated only: ${outdatedOnly ? chalk.green('on') : chalk.dim('off')}`,
  ]);
  console.log(table.toString());
  // Here and not before the list: the screen is cleared on every pass
  for (const error of errors) console.log(chalk.red(error));
}

function applyFilter(packages: Package[], filter: Filter, outdatedOnly: boolean): Package[] {
  return packages
    .filter(p => filter === 'all' || p.manager === filter)
    .filter(p => !outdatedOnly || p.outdated);
}

export async function mainLoop(allPackages: Package[], errors: string[]): Promise<void> {
  let filter: Filter = 'all';
  let outdatedOnly = false;

  try {
    while (true) {
      console.clear();
      renderHeader(allPackages, errors, filter, outdatedOnly);

      const visible = applyFilter(allPackages, filter, outdatedOnly);

      type ChoiceValue =
        | { kind: 'pkg'; pkg: Package }
        | { kind: 'changeFilter' }
        | { kind: 'toggleOutdated' }
        | { kind: 'quit' };

      const choices: Array<{ name: string; value: ChoiceValue } | Separator> = [
        { name: chalk.cyan(`[ Change filter: ${filter} ]`), value: { kind: 'changeFilter' } },
        { name: chalk.cyan(`[ Outdated only: ${outdatedOnly ? 'on' : 'off'} ]`), value: { kind: 'toggleOutdated' } },
        { name: chalk.red('[ Quit ]'), value: { kind: 'quit' } },
        new Separator(),
        ...visible.map(pkg => ({
          name: formatPackageChoice(pkg),
          value: { kind: 'pkg' as const, pkg },
          description: pkg.description,
        })),
      ];

      if (visible.length === 0) {
        choices.push(new Separator(chalk.dim('  (no packages match filter)')));
      }

      const chosen = await select<ChoiceValue>({
        message: 'Select a package',
        choices,
        pageSize: 20,
      });

      if (chosen.kind === 'quit') break;

      if (chosen.kind === 'changeFilter') {
        filter = await select<Filter>({
          message: 'Filter by manager',
          choices: [
            { name: 'All', value: 'all' },
            { name: chalk.yellow('Brew'), value: 'brew' },
            { name: chalk.red('npm'), value: 'npm' },
            { name: chalk.blue('pip'), value: 'pip' },
          ],
        });
        continue;
      }

      if (chosen.kind === 'toggleOutdated') {
        outdatedOnly = !outdatedOnly;
        continue;
      }

      // Package selected
      const { pkg } = chosen;
      const detailLines = [
        `${BADGE[pkg.manager]} ${chalk.bold(pkg.name)}`,
        `  version:  ${pkg.version}${pkg.latestVersion ? chalk.dim(` → ${pkg.latestVersion}`) : ''}`,
      ];
      if (pkg.description) detailLines.push(`  ${chalk.dim(pkg.description)}`);
      if (pkg.homepage)    detailLines.push(`  homepage: ${chalk.cyan(pkg.homepage)}`);
      if (pkg.license)     detailLines.push(`  license:  ${chalk.dim(pkg.license)}`);
      if (pkg.installDate) detailLines.push(`  installed: ${chalk.dim(pkg.installDate)}`);
      const action = await select<'remove' | 'update' | 'openUrl' | 'back'>({
        message: detailLines.join('\n'),
        choices: [
          ...(pkg.homepage ? [{ name: chalk.cyan('Open homepage'), value: 'openUrl' as const }] : []),
          { name: chalk.red('Remove'), value: 'remove' as const },
          { name: chalk.green('Update'), value: 'update' as const },
          { name: 'Back', value: 'back' as const },
        ],
      });

      if (action === 'back') continue;

      if (action === 'openUrl') {
        try {
          await execa('open', [pkg.homepage!]);
        } catch (err) {
          console.error(chalk.red(`Could not open the homepage: ${describeProblem(err, 'open')}`));
          await confirm({ message: 'Press enter to continue', default: true });
        }
        continue;
      }

      const ok = await confirm({
        message: `${action === 'remove' ? 'Remove' : 'Update'} ${pkg.name} (${pkg.manager}${pkg.isCask ? ' app or font' : ''})?`,
        default: false,
      });

      if (!ok) continue;

      let failure: string | undefined;
      try {
        console.log(chalk.dim(`Running ${action}...`));
        if (action === 'remove') {
          await runRemove(pkg);
        } else {
          await runUpdate(pkg);
        }
        console.log(chalk.green('✓ Done'));
      } catch (err) {
        console.error(chalk.red(`Error: ${(err as Error).message}`));
        failure = `${action === 'remove' ? 'Remove' : 'Update'} ${pkg.name} failed: ${describeProblem(err, pkg.manager)}`;
      }
      await confirm({ message: 'Press enter to continue', default: true });

      // After a failure too: it may have changed something before it stopped
      console.log(chalk.dim('Reloading packages...'));
      const result = await loadAll();
      allPackages = result.packages;
      errors = failure ? [failure, ...result.errors] : result.errors;
    }
  } catch (err) {
    if (err instanceof ExitPromptError) {
      console.log(chalk.dim('Bye.'));
      return;
    }
    throw err;
  }
}
