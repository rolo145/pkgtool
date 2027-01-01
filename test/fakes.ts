/**
 * Stand-ins for brew, npm, pip3 and open. They are the only commands on PATH, so no test can reach
 * the real ones and change what is installed on this Mac.
 */
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const formula = (name: string, fullName: string, homepage: string) => ({
  name, full_name: fullName, desc: `About ${name}`, homepage, license: 'MIT', outdated: false,
  installed: [{ version: '1.0.0', time: 1700000000, installed_on_request: true }],
});

const BREW_INFO = {
  formulae: [formula('bat', 'bat', 'https://bat.example'), formula('bun', 'oven-sh/bun/bun', 'https://bun.example')],
  casks: [{
    token: 'ghostty', full_token: 'ghostty', desc: 'Terminal', homepage: 'https://ghostty.example',
    installed: '1.0.0', installed_time: 1700000000, outdated: false,
  }],
};
const BREW_OUTDATED = {
  formulae: [{ name: 'oven-sh/bun/bun', installed_versions: ['1.0.0'], current_version: '1.1.0' }],
  casks: [{ name: 'ghostty', installed_versions: ['1.0.0'], current_version: '1.2.0' }],
};

const PIP_SHOW = `Name: bare
Version: 1.0
Summary:
Home-page:
Author: Jane
License:
Location: /opt/lib
---
Name: full
Version: 2.0
Summary: A full one
Home-page: https://full.example
Author: Jane
License: BSD
Location: /opt/lib`;

const print = (value: unknown) => `/bin/cat <<'EOF'\n${typeof value === 'string' ? value : JSON.stringify(value)}\nEOF`;

export const PIP_REFUSAL = 'echo "error: externally-managed-environment" >&2; echo "× This environment is externally managed" >&2; exit 1';

export function createFakes() {
  const root = mkdtempSync(join(tmpdir(), 'pkgtool-test-'));
  const bin = join(root, 'bin');
  const log = join(root, 'calls');
  mkdirSync(bin);

  /** Makes a command that answers by its first argument; the rest of `cases` is its last resort. */
  const set = (command: string, cases: Record<string, string>) => {
    const branches = Object.entries(cases).map(([pattern, script]) => `${pattern}) ${script}\n;;`).join('\n');
    writeFileSync(join(bin, command), `#!/bin/sh\necho "${command} $*" >> '${log}'\ncase "$*" in\n${branches}\nesac\n`);
    chmodSync(join(bin, command), 0o755);
  };

  const brew = { '"info "*': print(BREW_INFO), '"outdated "*': print(BREW_OUTDATED) };
  const npm = {
    '"list "*': print({ dependencies: { typescript: { version: '5.0.0' }, odd: { version: '1.0.0' } } }),
    '"outdated "*': `${print({ typescript: { current: '5.0.0', wanted: '5.1.0', latest: '5.1.0' } })}\nexit 1`,
    '"prefix "*': `echo '${root}'`,
  };
  const pip3 = {
    '*--outdated*': print([{ name: 'full', version: '2.0', latest_version: '3.0' }]),
    '"list "*': print([{ name: 'bare', version: '1.0' }, { name: 'full', version: '2.0' }]),
    '"show "*': print(PIP_SHOW),
  };
  set('brew', brew);
  set('npm', npm);
  set('pip3', pip3);
  set('open', { '*': 'exit 0' });

  for (const [name, homepage] of [['typescript', 'https://ts.example'], ['odd', 'jane/odd']] as const) {
    mkdirSync(join(root, 'lib', 'node_modules', name), { recursive: true });
    writeFileSync(join(root, 'lib', 'node_modules', name, 'package.json'), JSON.stringify({ name, homepage }));
  }

  return {
    bin,
    /** Changes some answers of a command, the others stay. */
    change(command: 'brew' | 'npm' | 'pip3' | 'open', cases: Record<string, string>) {
      set(command, { ...cases, ...{ brew, npm, pip3, open: {} }[command], ...cases });
    },
    uninstall: (command: string) => rmSync(join(bin, command)),
    calls: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n') : []),
    remove: () => rmSync(root, { recursive: true, force: true }),
  };
}
