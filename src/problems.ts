/** Package managers fail with many lines. The list has room for one that says what is wrong. */
const MAX_LENGTH = 160;

interface CommandError {
  code?: string;
  stderr?: string;
  shortMessage?: string;
  message?: string;
}

/** One line about why a command of a package manager failed. */
export function describeProblem(error: unknown, command: string): string {
  const { code, stderr, shortMessage, message } = error as CommandError;
  if (code === 'ENOENT') return `${command} is not installed`;
  // JSON that does not parse, or has another shape than expected
  if (error instanceof SyntaxError || (error as Error).name === 'ZodError') return `${command} gave an unexpected answer`;

  const lines = (stderr || shortMessage || message || 'unknown problem').split('\n').map(line => line.trim()).filter(Boolean);
  const line = lines.find(text => /error/i.test(text)) ?? lines[0] ?? 'unknown problem';
  return line.length > MAX_LENGTH ? `${line.slice(0, MAX_LENGTH)}…` : line;
}

/** The note for a manager whose packages are listed, but not what is new. */
export function describeUnknownUpdates(error: unknown, command: string): string {
  return `new versions are unknown (${describeProblem(error, command)})`;
}

/** The address when it can be opened in a browser. Packages also have texts, paths and nothing in there. */
export function toWebAddress(value: unknown): string | undefined {
  return typeof value === 'string' && /^https?:\/\/[^\s/]\S*$/i.test(value) ? value : undefined;
}
