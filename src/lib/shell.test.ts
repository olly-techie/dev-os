import { describe, expect, it, vi } from 'vitest';
import { ROOT_ID, type FsState, createSeedFs, getPath, requirePath, resolvePath } from './fs';
import { completeInput, executeCommandLine } from './shell';
import { parseStatements, tokenize } from './shell-parser';

function run(line: string) {
  return executeCommandLine(line, { fs: createSeedFs(), cwd: '/' });
}

function requirePathAt(fs: FsState, cwdId: string, path: string): string {
  return requirePath(fs, cwdId === '/' ? ROOT_ID : cwdId, path);
}

const stripAnsi = (text: string) =>
  text.replace(new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g'), '');

describe('shell parser', () => {
  it('tokenizes quotes, escapes, variables, and operators', () => {
    const tokens = tokenize('echo "hello $USER" \'raw $USER\' a\\ b > out.txt', { USER: 'dev' });
    expect(tokens.map((t) => t.value)).toEqual([
      'echo',
      'hello dev',
      'raw $USER',
      'a b',
      '>',
      'out.txt',
    ]);
  });

  it('parses pipelines, connectors, and redirections', () => {
    const statements = parseStatements('cat a.txt | grep foo > out.txt && echo done', {});
    expect(statements).toHaveLength(2);
    expect(statements[0].connector).toBeNull();
    expect(statements[1].connector).toBe('&&');
    expect(statements[0].commands).toHaveLength(2);
    expect(statements[0].commands[0].argv[0].value).toBe('cat');
    expect(statements[0].commands[1].stdoutFile).toBe('out.txt');
    expect(statements[1].commands[0].argv[0].value).toBe('echo');
  });
});

describe('rich shell commands', () => {
  it('lists, navigates, and prints paths with globs and variables', () => {
    const listed = run('ls notes');
    expect(stripAnsi(listed.output)).toContain('today.md');

    const long = run('ls -l notes/*.md');
    expect(stripAnsi(long.output)).toContain('ideas.md');
    expect(stripAnsi(long.output)).toContain('-rw-r--r--');

    const nav = executeCommandLine('cd sample-project && pwd && cd src && pwd', {
      fs: createSeedFs(),
      cwd: '/',
    });
    expect(stripAnsi(nav.output)).toBe('/sample-project\n/sample-project/src\n');
    expect(nav.cwd).toBe('/sample-project/src');
  });

  it('supports pipes, redirection, and connectors', () => {
    const piped = run('cat sample-project/src/main.ts | grep -n export');
    expect(stripAnsi(piped.output)).toContain('1:export function greet');

    const redirected = run(
      'echo "first" > notes/out.txt && echo "second" >> notes/out.txt && cat notes/out.txt',
    );
    expect(redirected.exitCode).toBe(0);
    const outId = requirePathAt(
      redirected.fs,
      requirePathAt(redirected.fs, '/', 'notes'),
      'out.txt',
    );
    expect(redirected.fs.nodes[outId].content).toBe('first\nsecond\n');
    expect(stripAnsi(redirected.output)).toContain('first\nsecond');

    const fallback = run('cd missing || echo recovered');
    expect(stripAnsi(fallback.output)).toContain('recovered');
    const shortCircuit = run('cd missing && echo never');
    expect(stripAnsi(shortCircuit.output)).not.toContain('never');
  });

  it('creates, copies, moves, and deletes files and folders', () => {
    let result = run('mkdir -p work/deep && touch work/a.txt && echo hi > work/deep/b.txt');
    expect(result.exitCode).toBe(0);
    result = executeCommandLine(
      'cp -r work work-copy && mv work-copy/a.txt notes/moved.txt && rm -r work-copy',
      {
        fs: result.fs,
        cwd: result.cwd,
      },
    );
    expect(result.exitCode).toBe(0);
    const notesId = requirePathAt(result.fs, '/', 'notes');
    expect(getPath(result.fs, requirePathAt(result.fs, notesId, 'moved.txt'))).toBe(
      '/notes/moved.txt',
    );
    expect(resolvePath(result.fs, ROOT_ID, 'work-copy')).toBeNull();
    expect(result.fs.nodes[requirePathAt(result.fs, '/', 'work/deep/b.txt')]).toBeDefined();
  });

  it('provides text utilities over files and stdin', () => {
    expect(stripAnsi(run('head -n 2 notes/today.md').output)).toContain('# Today');
    expect(stripAnsi(run('tail -n 1 notes/today.md').output)).toContain('terminal');
    expect(stripAnsi(run('wc -l < notes/ideas.md').output)).toBe('4\n');
    expect(stripAnsi(run('wc -l notes/ideas.md').output)).toContain('notes/ideas.md');
    expect(stripAnsi(run('printf "%s=%d\\n" count 3').output)).toBe('count=3\n');

    const sorted = run('echo "b\na\na" | sort -u');
    expect(stripAnsi(sorted.output)).toBe('a\nb\n');
    const uniq = run('echo "a\na\nb" | uniq -c');
    expect(stripAnsi(uniq.output)).toContain('2 a');
  });

  it('renders tree, stat, help, env, and agent placeholders', () => {
    expect(stripAnsi(run('tree notes').output)).toContain('directories,');
    expect(stripAnsi(run('stat README.md').output)).toContain('Type: file');
    expect(stripAnsi(run('help grep').output)).toContain('grep [-i]');
    expect(stripAnsi(run('env USER').output)).toBe('dev\n');
    expect(stripAnsi(run('agents').output)).toContain('v3');
  });

  it('wires open and theme callbacks into the desktop', () => {
    const openApp = vi.fn();
    const setTheme = vi.fn();
    const fs = createSeedFs();
    const fileId = requirePathAt(fs, '/', 'notes/today.md');
    const result = executeCommandLine('open editor notes/today.md; theme nord', {
      fs,
      cwd: '/',
      openApp,
      setTheme,
    });
    expect(result.exitCode).toBe(0);
    expect(openApp).toHaveBeenCalledWith('editor', { fileId });
    expect(setTheme).toHaveBeenCalledWith('nord');
  });

  it('reports unknown commands and errors without mutating the FS', () => {
    const result = run('bogus-command');
    expect(result.exitCode).toBe(1);
    expect(stripAnsi(result.output)).toContain('command not found');

    const badRm = run('rm notes');
    expect(badRm.exitCode).toBe(1);
    expect(badRm.fs.nodes[requirePathAt(badRm.fs, '/', 'notes')]).toBeDefined();
  });

  it('completes commands and file paths', () => {
    const ctx = { fs: createSeedFs(), cwd: '/' };
    expect(completeInput('gr', ctx).value).toBe('grep ');
    expect(completeInput('cat notes/to', ctx).value).toBe('cat notes/today.md ');
    expect(completeInput('cd notes/', ctx).candidates).toContain('today.md');
  });
});
