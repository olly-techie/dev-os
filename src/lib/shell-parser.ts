import { type FsState, expandPathGlob, getNode, resolvePath } from './fs';

export type ShellToken =
  | { kind: 'word'; value: string; quoted: boolean }
  | { kind: 'op'; value: '|' | '&&' | '||' | ';' | '>' | '>>' | '<' };

export interface ArgToken {
  value: string;
  quoted: boolean;
}

export interface CommandSpec {
  argv: ArgToken[];
  stdinFile?: string;
  stdoutFile?: string;
  append: boolean;
}

export interface ParsedStatement {
  commands: CommandSpec[];
  connector: ';' | '&&' | '||' | null;
}

const OPERATORS = ['&&', '||', '>>', '|', ';', '>', '<'] as const;

export function expandVariables(input: string, env: Record<string, string>): string {
  return input.replace(
    /\$(\{[A-Za-z_][A-Za-z0-9_]*\}|[A-Za-z_][A-Za-z0-9_]*|\?)/g,
    (_match, name: string) => {
      const key = name === '?' ? '?' : name.replace(/[{}]/g, '');
      return env[key] ?? '';
    },
  );
}

export function tokenize(input: string, env: Record<string, string>): ShellToken[] {
  const tokens: ShellToken[] = [];
  let i = 0;

  while (i < input.length) {
    const char = input[i];
    if (/\s/.test(char)) {
      i += 1;
      continue;
    }

    const op = OPERATORS.find((candidate) => input.startsWith(candidate, i));
    if (op) {
      tokens.push({ kind: 'op', value: op });
      i += op.length;
      continue;
    }

    let value = '';
    let quoted = false;
    while (
      i < input.length &&
      !/\s/.test(input[i]) &&
      !OPERATORS.some((op2) => input.startsWith(op2, i))
    ) {
      const current = input[i];
      if (current === "'") {
        quoted = true;
        i += 1;
        while (i < input.length && input[i] !== "'") {
          value += input[i];
          i += 1;
        }
        if (i >= input.length) throw new Error('Unterminated single quote');
        i += 1;
      } else if (current === '"') {
        quoted = true;
        i += 1;
        let raw = '';
        while (i < input.length && input[i] !== '"') {
          if (input[i] === '\\' && i + 1 < input.length && '\\"$`'.includes(input[i + 1])) {
            raw += input[i + 1];
            i += 2;
          } else {
            raw += input[i];
            i += 1;
          }
        }
        if (i >= input.length) throw new Error('Unterminated double quote');
        i += 1;
        value += expandVariables(raw, env);
      } else if (current === '\\' && i + 1 < input.length) {
        value += input[i + 1];
        i += 2;
      } else {
        const next = input.slice(i).match(/^[^'"\\\s|;&<>]+/);
        if (next) {
          value += expandVariables(next[0], env);
          i += next[0].length;
        } else {
          value += input[i];
          i += 1;
        }
      }
    }
    if (value || quoted) tokens.push({ kind: 'word', value, quoted });
  }
  return tokens;
}

export function parseStatements(input: string, env: Record<string, string>): ParsedStatement[] {
  const tokens = tokenize(input, env);
  if (tokens.length === 0) return [];

  const statements: ParsedStatement[] = [];
  let commands: CommandSpec[] = [];
  let current: CommandSpec = { argv: [], append: false };
  let pendingRedirect: 'in' | 'out' | 'append' | null = null;
  let connector: ';' | '&&' | '||' | null = null;

  const finishCommand = () => {
    if (pendingRedirect)
      throw new Error(`Missing file after ${pendingRedirect === 'in' ? '<' : '>'}`);
    if (current.argv.length || current.stdinFile || current.stdoutFile) commands.push(current);
    current = { argv: [], append: false };
  };
  const finishStatement = (nextConnector: ';' | '&&' | '||' | null) => {
    finishCommand();
    if (commands.length) statements.push({ commands, connector });
    commands = [];
    connector = nextConnector;
  };

  for (const token of tokens) {
    if (token.kind === 'word') {
      if (pendingRedirect === 'in') {
        current.stdinFile = token.value;
        pendingRedirect = null;
      } else if (pendingRedirect === 'out' || pendingRedirect === 'append') {
        current.stdoutFile = token.value;
        current.append = pendingRedirect === 'append';
        pendingRedirect = null;
      } else {
        current.argv.push({ value: token.value, quoted: token.quoted });
      }
      continue;
    }

    switch (token.value) {
      case '>':
      case '>>':
        if (pendingRedirect) throw new Error('Invalid redirection');
        pendingRedirect = token.value === '>>' ? 'append' : 'out';
        break;
      case '<':
        if (pendingRedirect) throw new Error('Invalid redirection');
        pendingRedirect = 'in';
        break;
      case '|':
        finishCommand();
        break;
      case ';':
      case '&&':
      case '||':
        finishStatement(token.value);
        break;
    }
  }
  finishStatement(null);
  return statements;
}

export function expandArguments(argv: ArgToken[], fs: FsState, cwdId: string): string[] {
  const result: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (index === 0 || token.quoted || !/[*?]/.test(token.value)) {
      result.push(token.value);
      continue;
    }
    const matches = expandPathGlob(fs, cwdId, token.value);
    if (matches.length > 0) {
      const slash = token.value.lastIndexOf('/');
      const prefix = slash >= 0 ? token.value.slice(0, slash + 1) : '';
      result.push(...matches.map((id) => `${prefix}${getNode(fs, id)?.name ?? ''}`));
    } else {
      result.push(token.value);
    }
  }
  return result;
}

export function resolveFileArg(
  fs: FsState,
  cwdId: string,
  path: string,
): { id: string } | { error: string } {
  const id = resolvePath(fs, cwdId, path);
  return id ? { id } : { error: `No such file or directory: ${path}` };
}
