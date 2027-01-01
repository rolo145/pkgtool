import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runRemove, runUpdate } from '../src/actions.js';
import { loadAll } from '../src/loaders/index.js';
import { toWebAddress } from '../src/problems.js';
import type { Package } from '../src/types.js';
import { createFakes, PIP_REFUSAL } from './fakes.js';

const PATH = process.env.PATH;
let fakes: ReturnType<typeof createFakes>;

beforeEach(() => {
  fakes = createFakes();
  process.env.PATH = fakes.bin;
});
afterEach(() => {
  process.env.PATH = PATH;
  fakes.remove();
});

async function load() {
  const { packages, errors } = await loadAll();
  const find = (name: string) => packages.find(pkg => pkg.name === name)!;
  return { packages, errors, find };
}

const NPM_OFFLINE = `echo '{"error":{"code":"ENOTFOUND","summary":"no network"}}'; echo "npm error code ENOTFOUND" >&2; exit 1`;

test('lists everything, Homebrew apps and packages from taps included, with new versions', async () => {
  const { packages, errors, find } = await load();
  assert.deepEqual(errors, []);
  assert.deepEqual(packages.map(pkg => pkg.name), ['bat', 'bun', 'ghostty', 'typescript', 'odd', 'bare', 'full']);
  assert.equal(find('bat').outdated, false);
  assert.equal(find('bun').latestVersion, '1.1.0');
  assert.equal(find('ghostty').latestVersion, '1.2.0');
  assert.equal(find('typescript').latestVersion, '5.1.0');
  assert.equal(find('full').latestVersion, '3.0');
});

test('an empty field of pip show stays empty', async () => {
  const { find } = await load();
  const { description, homepage, license } = find('bare');
  assert.deepEqual([description, homepage, license], [undefined, undefined, undefined]);
  assert.deepEqual([find('full').homepage, find('full').license], ['https://full.example', 'BSD']);
});

test('only a web address is a homepage', async () => {
  assert.equal((await load()).find('odd').homepage, undefined);
  for (const value of ['Author: Jane', 'jane/odd', 'file:///etc/hosts', '-a Calculator', 'https://', 'https://a b', '', null, 5]) {
    assert.equal(toWebAddress(value), undefined, String(value));
  }
  assert.equal(toWebAddress('http://a.example/b?c#d'), 'http://a.example/b?c#d');
});

test('a manager that is missing or fails is named, the others are listed', async () => {
  fakes.uninstall('pip3');
  fakes.uninstall('brew');
  fakes.change('npm', { '"list "*': 'echo "npm error broken" >&2; exit 1' });
  const { packages, errors } = await load();
  assert.deepEqual(packages, []);
  assert.deepEqual(errors, [
    'brew: not loaded (brew is not installed)',
    'npm: not loaded (npm error broken)',
    'pip: not loaded (pip3 is not installed)',
  ]);
});

test('when new versions cannot be found out, the packages stay', async () => {
  fakes.change('brew', { '"outdated "*': 'echo "Error: no network" >&2; exit 1' });
  fakes.change('npm', { '"outdated "*': NPM_OFFLINE });
  fakes.change('pip3', { '*--outdated*': 'echo "not json"' });
  const { packages, errors } = await load();
  assert.equal(packages.length, 7);
  assert.equal(packages.some(pkg => pkg.outdated), false);
  assert.deepEqual(errors, [
    'brew: new versions are unknown (Error: no network)',
    'npm: new versions are unknown (npm error code ENOTFOUND)',
    'pip: new versions are unknown (pip3 gave an unexpected answer)',
  ]);
});

test('one odd entry does not hide the rest of its manager', async () => {
  const info = { name: 'bat', full_name: 'bat', homepage: null, outdated: false, installed: [{ version: '1.0.0' }] };
  const list = {
    problems: ['missing: peer@1'],
    dependencies: { typescript: { version: '5.0.0' }, linked: { resolved: 'file:../linked' }, peer: { required: '1', missing: true } },
    error: { code: 'ELSPROBLEMS' },
  };
  fakes.change('brew', { '"info "*': `echo '${JSON.stringify({ formulae: [info], casks: [] })}'` });
  fakes.change('npm', { '"list "*': `echo '${JSON.stringify(list)}'; echo "npm error ELSPROBLEMS" >&2; exit 1` });
  const { packages, errors, find } = await load();
  assert.deepEqual(errors, []);
  assert.deepEqual(packages.map(pkg => pkg.name), ['bat', 'typescript', 'linked', 'bare', 'full']);
  assert.deepEqual([find('bat').homepage, find('linked').version], [undefined, '']);
});

test('npm list that fails for real is not an empty list', async () => {
  fakes.change('npm', { '"list "*': NPM_OFFLINE });
  assert.deepEqual((await load()).errors, ['npm: not loaded (npm error code ENOTFOUND)']);
});

test('npm outdated that fails without a word is not "all up to date"', async () => {
  fakes.change('npm', { '"outdated "*': 'echo "npm error crashed" >&2; exit 1' });
  assert.deepEqual((await load()).errors, ['npm: new versions are unknown (npm error crashed)']);
  fakes.change('npm', { '"outdated "*': 'exit 0' });
  assert.deepEqual((await load()).errors, []);
});

test('remove and update run exactly these commands', async () => {
  const { find } = await load();
  const before = fakes.calls().length;
  for (const name of ['bat', 'bun', 'ghostty', 'typescript', 'full']) {
    await runRemove(find(name));
    await runUpdate(find(name));
  }
  assert.deepEqual(fakes.calls().slice(before), [
    'brew uninstall --formula bat', 'brew upgrade --formula bat',
    'brew uninstall --formula oven-sh/bun/bun', 'brew upgrade --formula oven-sh/bun/bun',
    'brew uninstall --cask ghostty', 'brew upgrade --cask ghostty',
    'npm uninstall -g typescript', 'npm update -g typescript',
    'pip3 uninstall -y full', 'pip3 install --upgrade full',
  ]);
});

test('says why pip of a managed Python changes nothing, and keeps other errors', async () => {
  const pkg: Package = { name: 'full', version: '2.0', manager: 'pip', outdated: true };
  fakes.change('pip3', { '"uninstall "*': PIP_REFUSAL, '"install "*': 'echo "no space left" >&2; exit 1' });
  await assert.rejects(runRemove(pkg), /^Error: pip changed nothing\. This Python comes from Homebrew/);
  await assert.rejects(runUpdate(pkg), /no space left/);
  assert.equal(fakes.calls().some(call => call.includes('--break-system-packages')), false);
});

const DOWN = '\x1b[B';
const ENTER = '\r';

/** Runs the whole tool. Each key is pressed once the text before it has appeared. */
function runTool(script: Array<[awaited: string, key: string]>) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/index.ts'], { cwd: root, env: { PATH: fakes.bin } });
  let output = '';
  let seen = 0;
  let next = 0;
  const onData = (chunk: Buffer) => {
    output += chunk;
    while (next < script.length) {
      const at = output.indexOf(script[next]![0], seen);
      if (at === -1) return;
      seen = output.length;
      for (const key of script[next]![1].match(/\x1b\[B|./gs) ?? []) child.stdin.write(key);
      next++;
    }
  };
  child.stdout.on('data', onData);
  child.stderr.on('data', onData);
  return new Promise<{ code: number | null; output: string }>(resolve => {
    child.on('close', code => resolve({ code, output: output.replace(/\x1b\[[\d;?]*[A-Za-z]/g, '') }));
  });
}

const LIST = 'Select a package';
const QUIT = DOWN + DOWN + ENTER;

test('a load error stays under the header each time the list is drawn', { timeout: 20_000 }, async () => {
  fakes.uninstall('pip3');
  const { code, output } = await runTool([[LIST, DOWN + ENTER], [LIST, QUIT]]);
  assert.equal(code, 0);
  const headers = output.match(/outdated only: (on|off)[^]*?Select a package/g) ?? [];
  assert.equal(headers.length, 2);
  for (const header of headers) assert.match(header, /pip: not loaded \(pip3 is not installed\)/);
});

test('a homepage that does not open is said and the tool goes on', { timeout: 20_000 }, async () => {
  fakes.change('open', { '*': 'echo "no browser" >&2; exit 1' });
  const { code, output } = await runTool([
    [LIST, DOWN + DOWN + DOWN + ENTER],
    ['Open homepage', ENTER],
    ['Press enter', ENTER],
    [LIST, QUIT],
  ]);
  assert.equal(code, 0, output);
  assert.match(output, /Could not open the homepage: no browser/);
  assert.equal(fakes.calls().at(-1), 'open https://bat.example');
});

test('after a failed action the list is loaded again and the error stays', { timeout: 20_000 }, async () => {
  fakes.change('brew', { '"uninstall "*': 'echo "Error: bat is needed by other" >&2; exit 1' });
  const { code, output } = await runTool([
    [LIST, DOWN + DOWN + DOWN + ENTER],
    ['Open homepage', DOWN + ENTER],
    ['Remove bat', 'y' + ENTER],
    ['Press enter', ENTER],
    [LIST, QUIT],
  ]);
  assert.equal(code, 0, output);
  const calls = fakes.calls();
  assert.equal(calls.lastIndexOf('brew info --json=v2 --installed') > calls.indexOf('brew uninstall --formula bat'), true);
  const headers = output.match(/outdated only: off[^]*?Select a package/g) ?? [];
  assert.match(headers.at(-1)!, /Remove bat failed: Error: bat is needed by other/);
});
