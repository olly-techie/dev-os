import {
  ROOT_ID,
  type FsNode,
  type FsState,
  copyNode,
  createNode,
  deleteNode,
  getChildren,
  getPath,
  getNode,
  matchGlob,
  moveNode,
  renameNode,
  resolvePath,
  writeFile,
} from './fs';
import { type CommandSpec, expandArguments, parseStatements, resolveFileArg } from './shell-parser';
import { type AppId } from './window-manager';
import { THEMES, type ThemeId } from './themes';

const COLOR = {
  accent: '\x1b[36m',
  blue: '\x1b[34m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  dim: '\x1b[2m',
  reset: '\x1b[0m',
} as const;

function paint(text: string, color: keyof typeof COLOR, enabled: boolean): string {
  return enabled ? `${COLOR[color]}${text}${COLOR.reset}` : text;
}

export interface CommandDoc {
  name: string;
  usage: string;
  summary: string;
}

export const COMMAND_DOCS: CommandDoc[] = [
  { name: 'help', usage: 'help [command]', summary: 'List commands or show command usage' },
  { name: 'ls', usage: 'ls [-l] [-a] [path...]', summary: 'List directory contents' },
  { name: 'cd', usage: 'cd [path|-|~]', summary: 'Change working directory' },
  { name: 'pwd', usage: 'pwd', summary: 'Print working directory' },
  { name: 'cat', usage: 'cat [-n] <file...>', summary: 'Print file contents (or stdin with -)' },
  { name: 'echo', usage: 'echo [-n] [text...]', summary: 'Print text' },
  {
    name: 'printf',
    usage: 'printf <format> [args...]',
    summary: 'Print formatted text (%s, %d, \\n)',
  },
  { name: 'touch', usage: 'touch <file...>', summary: 'Create empty files' },
  { name: 'mkdir', usage: 'mkdir [-p] <dir...>', summary: 'Create directories' },
  { name: 'rm', usage: 'rm [-r] [-f] <path...>', summary: 'Remove files (use -r for folders)' },
  { name: 'mv', usage: 'mv <source...> <dest>', summary: 'Move or rename files and folders' },
  { name: 'cp', usage: 'cp [-r] <source...> <dest>', summary: 'Copy files and folders' },
  { name: 'find', usage: 'find [path] [-name pattern]', summary: 'Find files recursively' },
  {
    name: 'grep',
    usage: 'grep [-i] [-n] [-v] <pattern> [file...]',
    summary: 'Search lines with a regex',
  },
  { name: 'head', usage: 'head [-n count] [file...]', summary: 'Print first lines' },
  { name: 'tail', usage: 'tail [-n count] [file...]', summary: 'Print last lines' },
  { name: 'wc', usage: 'wc [-l] [-w] [-c] [file...]', summary: 'Count lines, words, bytes' },
  { name: 'sort', usage: 'sort [-r] [-u] [file...]', summary: 'Sort lines' },
  { name: 'uniq', usage: 'uniq [-c] [file...]', summary: 'Collapse adjacent duplicate lines' },
  { name: 'tree', usage: 'tree [path]', summary: 'Print a directory tree' },
  { name: 'stat', usage: 'stat <path>', summary: 'Show node metadata' },
  { name: 'date', usage: 'date', summary: 'Print current date and time' },
  { name: 'whoami', usage: 'whoami', summary: 'Print current user' },
  { name: 'env', usage: 'env [NAME]', summary: 'Print shell variables' },
  { name: 'history', usage: 'history', summary: 'Print command history' },
  { name: 'clear', usage: 'clear', summary: 'Clear the terminal' },
  {
    name: 'open',
    usage: 'open <app> [file]',
    summary: 'Launch an app (settings|terminal|editor|files|notes|preview)',
  },
  { name: 'edit', usage: 'edit <file>', summary: 'Open a file in the editor' },
  { name: 'theme', usage: 'theme [name]', summary: 'List or switch themes' },
  { name: 'agents', usage: 'agents', summary: 'Agent pane status (arrives in v3)' },
];

export interface ShellContext {
  fs: FsState;
  cwd: string;
  env?: Record<string, string>;
  history?: string[];
  openApp?: (appId: AppId, options?: { fileId?: string }) => void;
  setTheme?: (theme: ThemeId) => void;
}

export interface ShellResult {
  fs: FsState;
  cwd: string;
  env: Record<string, string>;
  output: string;
  clear: boolean;
  exitCode: number;
}

interface CommandContext {
  fs: FsState;
  cwdId: string;
  env: Record<string, string>;
  argv: string[];
  stdin: string;
  color: boolean;
  ctx: ShellContext;
}

interface CommandResult {
  fs: FsState;
  stdout: string;
  exitCode: number;
  clear?: boolean;
  cwdId?: string;
  env?: Record<string, string>;
}

type Builtin = (command: CommandContext) => CommandResult;

const ok = (
  command: CommandContext,
  stdout = '',
  extra: Partial<CommandResult> = {},
): CommandResult => ({
  fs: command.fs,
  stdout,
  exitCode: 0,
  ...extra,
});
const fail = (command: CommandContext, message: string): CommandResult => ({
  fs: command.fs,
  stdout: `${paint(`devsh: ${message}`, 'red', command.color)}\n`,
  exitCode: 1,
});

function readText(fs: FsState, cwdId: string, path: string): string | null {
  const resolved = resolveFileArg(fs, cwdId, path);
  if ('error' in resolved) return null;
  const node = getNode(fs, resolved.id);
  return node?.type === 'file' ? (node.content ?? '') : null;
}

function readStdinOrFiles(
  command: CommandContext,
  files: string[],
): { text: string; error?: string } {
  if (files.length === 0 || (files.length === 1 && files[0] === '-')) {
    return { text: command.stdin };
  }
  const parts: string[] = [];
  for (const file of files) {
    const text = readText(command.fs, command.cwdId, file);
    if (text === null) return { text: '', error: `No such file or directory: ${file}` };
    parts.push(text);
  }
  return { text: parts.join('') };
}

function writeOutputFile(
  fs: FsState,
  cwdId: string,
  path: string,
  content: string,
  append: boolean,
): FsState {
  const resolved = resolvePath(fs, cwdId, path);
  if (resolved) {
    const node = getNode(fs, resolved);
    if (!node || node.type !== 'file') throw new Error(`Is a directory: ${path}`);
    return writeFile(fs, node.id, append ? (node.content ?? '') + content : content);
  }
  const slash = path.lastIndexOf('/');
  const dirPart = slash >= 0 ? path.slice(0, slash) || '/' : '.';
  const name = slash >= 0 ? path.slice(slash + 1) : path;
  const parentId = resolvePath(fs, cwdId, dirPart);
  if (!parentId || getNode(fs, parentId)?.type !== 'folder') {
    throw new Error(`No such file or directory: ${path}`);
  }
  return createNode(fs, parentId, name, 'file', content).state;
}

function splitFlags(
  argv: string[],
  valueFlags: Record<string, string> = {},
): { flags: Set<string>; values: Record<string, string>; args: string[] } {
  const flags = new Set<string>();
  const values: Record<string, string> = {};
  const args: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') {
      args.push(...argv.slice(i + 1));
      break;
    }
    if (arg.startsWith('-') && arg.length > 1) {
      for (const char of arg.slice(1)) {
        if (char in valueFlags) {
          values[char] = argv[++i] ?? '';
        } else {
          flags.add(char);
        }
      }
    } else {
      args.push(arg);
    }
  }
  return { flags, values, args };
}

function formatMode(node: FsNode): string {
  return node.type === 'folder' ? 'drwxr-xr-x' : '-rw-r--r--';
}

const BUILTINS: Record<string, Builtin> = {
  help(command) {
    const [topic] = command.argv;
    if (topic) {
      const doc = COMMAND_DOCS.find((item) => item.name === topic);
      if (!doc) return fail(command, `No help topic: ${topic}`);
      return ok(command, `${paint(doc.usage, 'accent', command.color)}\n  ${doc.summary}\n`);
    }
    const width = Math.max(...COMMAND_DOCS.map((doc) => doc.usage.length));
    const lines = COMMAND_DOCS.map(
      (doc) => `  ${paint(doc.usage.padEnd(width), 'accent', command.color)}  ${doc.summary}`,
    );
    return ok(
      command,
      `${paint('devsh built-ins', 'yellow', command.color)}\n${lines.join('\n')}\n\n` +
        'Supports quotes, $VARS, * and ? globs, | pipes, > and >> redirection, &&, ||, and ;.\n' +
        'Press Tab to complete commands and paths; Up/Down for history; Ctrl+L to clear.\n',
    );
  },

  ls(command) {
    const { flags, args } = splitFlags(command.argv);
    const targets = args.length ? args : ['.'];
    const parts: string[] = [];
    let status = 0;
    for (const target of targets) {
      const resolved = resolveFileArg(command.fs, command.cwdId, target);
      if ('error' in resolved) {
        parts.push(paint(resolved.error, 'red', command.color));
        status = 1;
        continue;
      }
      const node = getNode(command.fs, resolved.id);
      if (!node) continue;
      let entries = node.type === 'folder' ? getChildren(command.fs, node.id) : [node];
      if (!flags.has('a')) entries = entries.filter((entry) => !entry.name.startsWith('.'));
      if (targets.length > 1)
        parts.push(`${paint(getPath(command.fs, node.id), 'yellow', command.color)}:`);
      if (flags.has('l')) {
        parts.push(
          ...entries.map((entry) => {
            const name = entry.type === 'folder' ? `${entry.name}/` : entry.name;
            const size = entry.type === 'file' ? (entry.content ?? '').length : 0;
            return `${formatMode(entry)}  ${String(size).padStart(6)}  ${paint(name, entry.type === 'folder' ? 'blue' : 'green', command.color)}`;
          }),
        );
      } else {
        parts.push(
          entries
            .map((entry) =>
              paint(
                entry.type === 'folder' ? `${entry.name}/` : entry.name,
                entry.type === 'folder' ? 'blue' : 'green',
                command.color,
              ),
            )
            .join('  '),
        );
      }
    }
    return {
      fs: command.fs,
      stdout: parts.join('\n') + (parts.length ? '\n' : ''),
      exitCode: status,
    };
  },

  cd(command) {
    const [target = '~'] = command.argv;
    if (target === '-') {
      const previous = command.env.OLDPWD;
      if (!previous) return fail(command, 'OLDPWD not set');
      return changeDir(command, previous);
    }
    return changeDir(command, target);
  },

  pwd(command) {
    return ok(command, `${command.env.PWD}\n`);
  },

  cat(command) {
    const { flags, args } = splitFlags(command.argv);
    const input = readStdinOrFiles(command, args.length ? args : ['-']);
    if (input.error) return fail(command, input.error);
    const text = flags.has('n')
      ? input.text
          .split('\n')
          .map((line, index) => `${String(index + 1).padStart(5)}  ${line}`)
          .join('\n')
      : input.text;
    return ok(command, text.endsWith('\n') || !text ? text : `${text}\n`);
  },

  echo(command) {
    const { flags, args } = splitFlags(command.argv);
    return ok(command, `${args.join(' ')}${flags.has('n') ? '' : '\n'}`);
  },

  printf(command) {
    const [format = '', ...args] = command.argv;
    let index = 0;
    const text = format
      .replace(/\\n/g, '\n')
      .replace(/\\t/g, '\t')
      .replace(/%[sd]/g, (spec) => {
        const value = args[index++];
        return spec === '%d' ? String(Number(value) || 0) : (value ?? '');
      });
    return ok(command, text);
  },

  touch(command) {
    if (!command.argv.length) return fail(command, 'touch: missing file operand');
    let fs = command.fs;
    for (const path of command.argv) {
      const resolved = resolvePath(fs, command.cwdId, path);
      if (resolved) {
        const node = getNode(fs, resolved);
        if (node?.type === 'folder') return fail(command, `Is a directory: ${path}`);
        continue;
      }
      try {
        fs = writeOutputFile(fs, command.cwdId, path, '', false);
      } catch (error) {
        return fail(command, (error as Error).message);
      }
    }
    return ok(command, '', { fs });
  },

  mkdir(command) {
    const { flags, args } = splitFlags(command.argv);
    if (!args.length) return fail(command, 'mkdir: missing operand');
    let fs = command.fs;
    for (const path of args) {
      const parts = path.split('/').filter(Boolean);
      let currentId = path.startsWith('/') ? ROOT_ID : command.cwdId;
      for (let i = 0; i < parts.length; i += 1) {
        const part = parts[i];
        if (part === '.') continue;
        if (part === '..') {
          currentId = getNode(fs, currentId)?.parentId ?? ROOT_ID;
          continue;
        }
        const existing = getChildren(fs, currentId).find((child) => child.name === part);
        if (existing) {
          if (existing.type !== 'folder') return fail(command, `Not a directory: ${part}`);
          currentId = existing.id;
          continue;
        }
        if (i < parts.length - 1 && !flags.has('p')) {
          return fail(command, `No such file or directory: ${path}`);
        }
        try {
          const created = createNode(fs, currentId, part, 'folder');
          fs = created.state;
          currentId = created.node.id;
        } catch (error) {
          return fail(command, (error as Error).message);
        }
      }
    }
    return ok(command, '', { fs });
  },

  rm(command) {
    const { flags, args } = splitFlags(command.argv);
    if (!args.length) return fail(command, 'rm: missing operand');
    let fs = command.fs;
    let status = 0;
    let stderr = '';
    for (const path of args) {
      const resolved = resolvePath(fs, command.cwdId, path);
      if (!resolved) {
        if (!flags.has('f')) {
          status = 1;
          stderr += paint(
            `rm: cannot remove '${path}': No such file or directory\n`,
            'red',
            command.color,
          );
        }
        continue;
      }
      const node = getNode(fs, resolved);
      if (node?.type === 'folder' && !flags.has('r')) {
        status = 1;
        stderr += paint(
          `rm: cannot remove '${path}': Is a directory (use -r)\n`,
          'red',
          command.color,
        );
        continue;
      }
      try {
        fs = deleteNode(fs, resolved);
      } catch (error) {
        status = 1;
        stderr += paint(`rm: ${(error as Error).message}\n`, 'red', command.color);
      }
    }
    return { fs, stdout: stderr, exitCode: status };
  },

  mv(command) {
    const args = command.argv;
    if (args.length < 2) return fail(command, 'mv: missing destination');
    const dest = args[args.length - 1];
    const sources = args.slice(0, -1);
    const destResolved = resolvePath(command.fs, command.cwdId, dest);
    const destNode = destResolved ? getNode(command.fs, destResolved) : undefined;
    if (sources.length > 1 && destNode?.type !== 'folder') {
      return fail(command, 'mv: destination must be a directory for multiple sources');
    }
    let fs = command.fs;
    for (const source of sources) {
      const sourceId = resolvePath(fs, command.cwdId, source);
      if (!sourceId) return fail(command, `mv: cannot stat '${source}': No such file or directory`);
      const targetFolder = destNode?.type === 'folder' ? destNode.id : destResolved;
      if (targetFolder && getNode(fs, targetFolder)?.type === 'folder') {
        try {
          fs = moveNode(fs, sourceId, targetFolder);
        } catch (error) {
          return fail(command, `mv: ${(error as Error).message}`);
        }
      } else {
        const slash = dest.lastIndexOf('/');
        const dirPart = slash >= 0 ? dest.slice(0, slash) || '/' : '.';
        const newName = slash >= 0 ? dest.slice(slash + 1) : dest;
        const parentId = resolvePath(fs, command.cwdId, dirPart);
        if (!parentId) return fail(command, `mv: no such directory: ${dirPart}`);
        try {
          fs = renameNode(fs, sourceId, newName);
          if (parentId !== getNode(fs, sourceId)?.parentId) fs = moveNode(fs, sourceId, parentId);
        } catch (error) {
          return fail(command, `mv: ${(error as Error).message}`);
        }
      }
    }
    return ok(command, '', { fs });
  },

  cp(command) {
    const { flags, args } = splitFlags(command.argv);
    if (args.length < 2) return fail(command, 'cp: missing destination');
    const dest = args[args.length - 1];
    const sources = args.slice(0, -1);
    const destResolved = resolvePath(command.fs, command.cwdId, dest);
    const destNode = destResolved ? getNode(command.fs, destResolved) : undefined;
    if (sources.length > 1 && destNode?.type !== 'folder') {
      return fail(command, 'cp: destination must be a directory for multiple sources');
    }
    let fs = command.fs;
    for (const source of sources) {
      const sourceId = resolvePath(fs, command.cwdId, source);
      if (!sourceId) return fail(command, `cp: cannot stat '${source}': No such file or directory`);
      const sourceNode = getNode(fs, sourceId);
      if (sourceNode?.type === 'folder' && !flags.has('r')) {
        return fail(command, `cp: cannot copy '${source}': is a directory (use -r)`);
      }
      if (destResolved && destNode?.type === 'file') {
        return fail(command, `cp: destination already exists: ${dest}`);
      }
      if (destNode?.type === 'folder') {
        fs = copyNode(fs, sourceId, destNode.id).state;
      } else {
        const slash = dest.lastIndexOf('/');
        const dirPart = slash >= 0 ? dest.slice(0, slash) || '/' : '.';
        const parentId = resolvePath(fs, command.cwdId, dirPart);
        if (!parentId) return fail(command, `cp: no such directory: ${dirPart}`);
        const copied = copyNode(fs, sourceId, parentId);
        fs = renameNode(copied.state, copied.node.id, slash >= 0 ? dest.slice(slash + 1) : dest);
      }
    }
    return ok(command, '', { fs });
  },

  find(command) {
    const { values, args } = splitFlags(command.argv, { n: 'name' });
    const [start = '.'] = args;
    const resolved = resolveFileArg(command.fs, command.cwdId, start);
    if ('error' in resolved) return fail(command, resolved.error);
    const pattern = values.n;
    const results: string[] = [];
    const visit = (id: string) => {
      const node = getNode(command.fs, id);
      if (!node) return;
      const path = getPath(command.fs, id);
      if (!pattern || matchGlob(node.name, pattern)) results.push(path);
      if (node.type === 'folder') for (const child of getChildren(command.fs, id)) visit(child.id);
    };
    visit(resolved.id);
    return ok(
      command,
      results.map((p) => paint(p, 'green', command.color)).join('\n') +
        (results.length ? '\n' : ''),
    );
  },

  grep(command) {
    const { flags, args } = splitFlags(command.argv);
    if (!args.length) return fail(command, 'grep: missing pattern');
    const [pattern, ...files] = args;
    let regex: RegExp;
    try {
      regex = new RegExp(pattern, flags.has('i') ? 'i' : '');
    } catch {
      return fail(command, `grep: invalid pattern: ${pattern}`);
    }
    const input = readStdinOrFiles(command, files);
    if (input.error) return fail(command, input.error);
    const prefix = files.length > 1 ? `${files.join(',')}:` : '';
    const lines = input.text.split('\n').map((line, index) => ({ line, index: index + 1 }));
    const matched = lines.filter(({ line }) =>
      flags.has('v') ? !regex.test(line) : regex.test(line),
    );
    const output = matched
      .map(({ line, index }) => {
        const label = flags.has('n') ? `${prefix}${index}:` : prefix;
        return label + paint(line, 'yellow', command.color && line.length > 0);
      })
      .join('\n');
    return ok(command, matched.length ? `${output}\n` : '', { exitCode: matched.length ? 0 : 1 });
  },

  head(command) {
    const { values, args } = splitFlags(command.argv, { n: 'count' });
    const count = Math.max(0, Number(values.n) || 10);
    const input = readStdinOrFiles(command, args);
    if (input.error) return fail(command, input.error);
    return ok(command, `${input.text.split('\n').slice(0, count).join('\n')}\n`);
  },

  tail(command) {
    const { values, args } = splitFlags(command.argv, { n: 'count' });
    const count = Math.max(0, Number(values.n) || 10);
    const input = readStdinOrFiles(command, args);
    if (input.error) return fail(command, input.error);
    const lines = input.text.replace(/\n$/, '').split('\n');
    return ok(command, `${lines.slice(Math.max(0, lines.length - count)).join('\n')}\n`);
  },

  wc(command) {
    const { flags, args } = splitFlags(command.argv);
    const input = readStdinOrFiles(command, args);
    if (input.error) return fail(command, input.error);
    const text = input.text;
    const lines = (text.match(/\n/g) ?? []).length;
    const words = text.trim() ? text.trim().split(/\s+/).length : 0;
    const bytes = text.length;
    const show = (key: string) => flags.size === 0 || flags.has(key);
    const cells = [
      show('l') ? String(lines) : null,
      show('w') ? String(words) : null,
      show('c') ? String(bytes) : null,
    ].filter((cell): cell is string => cell !== null);
    return ok(
      command,
      `${cells.join('  ')}${args.length && args[0] !== '-' ? `  ${args[0]}` : ''}\n`,
    );
  },

  sort(command) {
    const { flags, args } = splitFlags(command.argv);
    const input = readStdinOrFiles(command, args);
    if (input.error) return fail(command, input.error);
    const lines = input.text
      .split('\n')
      .filter((line, index, arr) => line !== '' || index < arr.length - 1);
    let sorted = lines.sort((a, b) => a.localeCompare(b));
    if (flags.has('r')) sorted = sorted.reverse();
    if (flags.has('u'))
      sorted = sorted.filter((line, index) => index === 0 || line !== sorted[index - 1]);
    return ok(command, `${sorted.join('\n')}\n`);
  },

  uniq(command) {
    const { flags, args } = splitFlags(command.argv);
    const input = readStdinOrFiles(command, args);
    if (input.error) return fail(command, input.error);
    const lines = input.text.replace(/\n$/, '').split('\n');
    const out: string[] = [];
    for (const line of lines) {
      const previous = out[out.length - 1];
      const base = flags.has('c') ? previous?.replace(/^\s*\d+\s/, '') : previous;
      if (line === base) {
        if (flags.has('c')) {
          const count = Number(previous.match(/^\s*(\d+)/)?.[1] ?? 0) + 1;
          out[out.length - 1] = `${count} ${line}`;
        }
      } else {
        out.push(flags.has('c') ? `1 ${line}` : line);
      }
    }
    return ok(command, `${out.join('\n')}\n`);
  },

  tree(command) {
    const [start = '.'] = command.argv;
    const resolved = resolveFileArg(command.fs, command.cwdId, start);
    if ('error' in resolved) return fail(command, resolved.error);
    const root = getNode(command.fs, resolved.id);
    if (!root) return fail(command, `No such file: ${start}`);
    const lines = [paint(getPath(command.fs, root.id), 'yellow', command.color)];
    let dirs = 0;
    let files = 0;
    const walk = (id: string, prefix: string) => {
      const children = getChildren(command.fs, id);
      children.forEach((child, index) => {
        const last = index === children.length - 1;
        const connector = last ? '└── ' : '├── ';
        const name = child.type === 'folder' ? `${child.name}/` : child.name;
        lines.push(
          `${prefix}${connector}${paint(name, child.type === 'folder' ? 'blue' : 'green', command.color)}`,
        );
        if (child.type === 'folder') {
          dirs += 1;
          walk(child.id, `${prefix}${last ? '    ' : '│   '}`);
        } else {
          files += 1;
        }
      });
    };
    if (root.type === 'folder') {
      dirs += 1;
      walk(root.id, '');
    } else {
      files += 1;
    }
    lines.push('', `${dirs} directories, ${files} files`);
    return ok(command, `${lines.join('\n')}\n`);
  },

  stat(command) {
    const [path] = command.argv;
    if (!path) return fail(command, 'stat: missing operand');
    const resolved = resolveFileArg(command.fs, command.cwdId, path);
    if ('error' in resolved) return fail(command, resolved.error);
    const node = getNode(command.fs, resolved.id);
    if (!node) return fail(command, `No such file: ${path}`);
    const lines = [
      `  File: ${getPath(command.fs, node.id)}`,
      `  Type: ${node.type}`,
      `  Size: ${node.type === 'file' ? (node.content ?? '').length : 0}`,
      `  Modified: ${new Date(node.updatedAt).toISOString()}`,
    ];
    return ok(command, `${lines.join('\n')}\n`);
  },

  date(command) {
    return ok(command, `${new Date().toString()}\n`);
  },

  whoami(command) {
    return ok(command, `${command.env.USER ?? 'dev'}\n`);
  },

  env(command) {
    const [name] = command.argv;
    if (name) return ok(command, command.env[name] ? `${command.env[name]}\n` : '');
    return ok(
      command,
      Object.entries(command.env)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => `${key}=${value}`)
        .join('\n') + '\n',
    );
  },

  history(command) {
    const history = command.ctx.history ?? [];
    return ok(
      command,
      history.map((line, index) => `${String(index + 1).padStart(4)}  ${line}`).join('\n') +
        (history.length ? '\n' : ''),
    );
  },

  clear(command) {
    return ok(command, '', { clear: true });
  },

  open(command) {
    const [appName, path] = command.argv;
    if (!appName) return fail(command, 'open: missing app name');
    const appIds: AppId[] = ['settings', 'terminal', 'editor', 'files', 'notes', 'preview'];
    if (!appIds.includes(appName as AppId)) {
      return fail(command, `open: unknown app '${appName}' (${appIds.join(', ')})`);
    }
    let fileId: string | undefined;
    if (path) {
      const resolved = resolveFileArg(command.fs, command.cwdId, path);
      if ('error' in resolved) return fail(command, resolved.error);
      if (getNode(command.fs, resolved.id)?.type !== 'file') {
        return fail(command, `open: not a file: ${path}`);
      }
      fileId = resolved.id;
    }
    command.ctx.openApp?.(appName as AppId, fileId ? { fileId } : undefined);
    return ok(
      command,
      `${paint(`Opened ${appName}${path ? ` (${path})` : ''}`, 'green', command.color)}\n`,
    );
  },

  edit(command) {
    return BUILTINS.open({ ...command, argv: ['editor', ...command.argv] });
  },

  theme(command) {
    const [name] = command.argv;
    if (!name) {
      const active = command.env.THEME ?? 'tokyo-night';
      const list = THEMES.map(
        (theme) =>
          `  ${theme.id === active ? paint('* ', 'accent', command.color) : '  '}${theme.id.padEnd(14)} ${theme.name}`,
      ).join('\n');
      return ok(command, `${list}\n`);
    }
    const match = THEMES.find(
      (theme) => theme.id === name || theme.name.toLowerCase() === name.toLowerCase(),
    );
    if (!match) return fail(command, `theme: unknown theme '${name}' (run 'theme' to list)`);
    command.ctx.setTheme?.(match.id);
    return ok(command, `${paint(`Theme: ${match.name}`, 'accent', command.color)}\n`, {
      env: { ...command.env, THEME: match.id },
    });
  },

  agents(command) {
    return ok(
      command,
      `${paint('Agent panes arrive in v3.', 'yellow', command.color)}\nStates: working | blocked | idle | done.\n`,
    );
  },
};

function changeDir(command: CommandContext, target: string): CommandResult {
  const resolved = resolvePath(command.fs, command.cwdId, target);
  if (!resolved) return fail(command, `cd: no such file or directory: ${target}`);
  const node = getNode(command.fs, resolved);
  if (node?.type !== 'folder') return fail(command, `cd: not a directory: ${target}`);
  const env = { ...command.env, OLDPWD: command.env.PWD, PWD: getPath(command.fs, resolved) };
  return ok(command, '', { cwdId: resolved, env });
}

function executeCommand(spec: CommandSpec, command: CommandContext): CommandResult {
  const argv = expandArguments(spec.argv, command.fs, command.cwdId);
  if (argv.length === 0) return ok(command);
  const builtin = BUILTINS[argv[0]];
  if (!builtin) return fail(command, `command not found: ${argv[0]}`);
  return builtin({ ...command, argv: argv.slice(1) });
}

export function executeCommandLine(line: string, ctx: ShellContext): ShellResult {
  let fs = ctx.fs;
  let env: Record<string, string> = {
    HOME: '/',
    USER: 'dev',
    SHELL: 'devsh',
    PWD: ctx.cwd,
    THEME: 'tokyo-night',
    ...ctx.env,
  };
  let cwdId = resolvePath(fs, ROOT_ID, env.PWD) ?? ROOT_ID;
  let output = '';
  let clear = false;
  let exitCode = 0;

  let statements;
  try {
    statements = parseStatements(line, env);
  } catch (error) {
    return {
      fs,
      cwd: env.PWD,
      env,
      output: `devsh: ${(error as Error).message}\n`,
      clear: false,
      exitCode: 2,
    };
  }

  for (const statement of statements) {
    if (statement.connector === '&&' && exitCode !== 0) continue;
    if (statement.connector === '||' && exitCode === 0) continue;

    let stdin = '';
    for (let index = 0; index < statement.commands.length; index += 1) {
      const spec = statement.commands[index];
      const isLast = index === statement.commands.length - 1;
      const color = isLast && !spec.stdoutFile;
      const command: CommandContext = { fs, cwdId, env, argv: [], stdin, color, ctx };

      if (spec.stdinFile) {
        const resolved = resolveFileArg(fs, cwdId, spec.stdinFile);
        if ('error' in resolved) {
          output += `devsh: ${resolved.error}\n`;
          exitCode = 1;
          break;
        }
        const node = getNode(fs, resolved.id);
        if (node?.type !== 'file') {
          output += `devsh: Is a directory: ${spec.stdinFile}\n`;
          exitCode = 1;
          break;
        }
        stdin = node.content ?? '';
      }

      const result = executeCommand(spec, { ...command, stdin });
      fs = result.fs;
      if (result.cwdId !== undefined) cwdId = result.cwdId;
      if (result.env) env = result.env;
      env.PWD = getPath(fs, cwdId);
      env['?'] = String(result.exitCode);
      if (result.clear) clear = true;

      if (spec.stdoutFile) {
        try {
          fs = writeOutputFile(fs, cwdId, spec.stdoutFile, result.stdout, spec.append);
        } catch (error) {
          output += `devsh: ${(error as Error).message}\n`;
          exitCode = 1;
          break;
        }
        stdin = '';
      } else if (isLast) {
        output += result.stdout;
      } else {
        stdin = result.stdout;
      }
      exitCode = result.exitCode;
    }
  }

  return { fs, cwd: env.PWD, env, output, clear, exitCode };
}

export interface CompletionResult {
  value: string;
  candidates: string[];
}

export function completeInput(line: string, ctx: ShellContext): CompletionResult {
  const trailingSpace = /\s$/.test(line);
  const current = trailingSpace ? '' : (line.split(/\s/).pop() ?? '');
  const prefix = trailingSpace ? line : line.slice(0, line.length - current.length);

  if (!prefix.trim()) {
    const matches = COMMAND_DOCS.map((doc) => doc.name).filter((name) => name.startsWith(current));
    if (matches.length === 1) return { value: `${matches[0]} `, candidates: matches };
    return { value: line, candidates: matches };
  }

  const slash = current.lastIndexOf('/');
  const dirPart = slash >= 0 ? current.slice(0, slash + 1) : '';
  const namePart = slash >= 0 ? current.slice(slash + 1) : current;
  const cwdId = resolvePath(ctx.fs, ROOT_ID, ctx.cwd) ?? ROOT_ID;
  const dirId = resolvePath(ctx.fs, cwdId, dirPart || '.');
  const folder = dirId ? getNode(ctx.fs, dirId) : undefined;
  if (!folder || folder.type !== 'folder') return { value: line, candidates: [] };

  const matches = getChildren(ctx.fs, folder.id).filter((child) => child.name.startsWith(namePart));
  if (matches.length === 1) {
    const suffix = matches[0].type === 'folder' ? '/' : ' ';
    return {
      value: `${prefix}${dirPart}${matches[0].name}${suffix}`,
      candidates: [matches[0].name],
    };
  }
  return { value: line, candidates: matches.map((m) => m.name) };
}
