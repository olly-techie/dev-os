import { describe, expect, it } from 'vitest';
import {
  ROOT_ID,
  copyNode,
  createEmptyFs,
  createNode,
  createSeedFs,
  deleteNode,
  expandPathGlob,
  getChildren,
  getPath,
  moveNode,
  renameNode,
  requirePath,
  resolvePath,
  writeFile,
} from './fs';

describe('virtual filesystem', () => {
  it('seeds a usable tree with README, notes, and a sample project', () => {
    const fs = createSeedFs();
    expect(requirePath(fs, ROOT_ID, '/README.md')).toBeTruthy();
    expect(getPath(fs, requirePath(fs, ROOT_ID, '/sample-project/src/main.ts'))).toBe(
      '/sample-project/src/main.ts',
    );
    expect(getChildren(fs, ROOT_ID).map((n) => n.name)).toEqual([
      'notes',
      'sample-project',
      'README.md',
    ]);
  });

  it('creates, writes, renames, and deletes nodes', () => {
    let fs = createEmptyFs();
    const folder = createNode(fs, ROOT_ID, 'work', 'folder');
    fs = folder.state;
    const file = createNode(fs, folder.node.id, 'hello.txt', 'file', 'hi');
    fs = file.state;

    expect(getPath(fs, file.node.id)).toBe('/work/hello.txt');
    fs = writeFile(fs, file.node.id, 'hello world');
    expect(fs.nodes[file.node.id].content).toBe('hello world');

    fs = renameNode(fs, file.node.id, 'greeting.txt');
    expect(fs.nodes[file.node.id].name).toBe('greeting.txt');

    fs = deleteNode(fs, folder.node.id);
    expect(fs.nodes[file.node.id]).toBeUndefined();
    expect(fs.nodes[folder.node.id]).toBeUndefined();
  });

  it('rejects duplicate names, invalid names, and root deletion', () => {
    const fs = createNode(createEmptyFs(), ROOT_ID, 'a', 'file').state;
    expect(() => createNode(fs, ROOT_ID, 'a', 'file')).toThrow(/Already exists/);
    expect(() => createNode(fs, ROOT_ID, '../x', 'file')).toThrow(/Invalid name/);
    expect(() => deleteNode(fs, ROOT_ID)).toThrow(/Cannot delete root/);
  });

  it('resolves relative and absolute paths including . and ..', () => {
    const fs = createSeedFs();
    const src = requirePath(fs, ROOT_ID, '/sample-project/src');
    expect(getPath(fs, requirePath(fs, src, '../README.md'))).toBe('/sample-project/README.md');
    expect(getPath(fs, requirePath(fs, src, '/notes/today.md'))).toBe('/notes/today.md');
    expect(resolvePath(fs, src, 'missing.txt')).toBeNull();
    expect(getPath(fs, requirePath(fs, src, '~'))).toBe('/');
  });

  it('moves and copies folders without cycles', () => {
    let fs = createSeedFs();
    const notes = requirePath(fs, ROOT_ID, '/notes');
    const project = requirePath(fs, ROOT_ID, '/sample-project');
    expect(() => moveNode(fs, project, requirePath(fs, ROOT_ID, '/sample-project/src'))).toThrow(
      /into itself/,
    );

    fs = moveNode(fs, notes, project);
    expect(getPath(fs, notes)).toBe('/sample-project/notes');

    const copied = copyNode(fs, requirePath(fs, ROOT_ID, '/sample-project/notes'), ROOT_ID);
    expect(getPath(copied.state, copied.node.id)).toBe('/notes');
    expect(getChildren(copied.state, copied.node.id).map((n) => n.name)).toContain('today.md');
  });

  it('expands glob patterns within a directory', () => {
    const fs = createSeedFs();
    const matches = expandPathGlob(fs, ROOT_ID, 'notes/*.md').map((id) => getPath(fs, id));
    expect(matches).toEqual(['/notes/ideas.md', '/notes/today.md']);
  });
});
