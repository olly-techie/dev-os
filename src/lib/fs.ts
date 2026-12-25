export type FsNodeType = 'file' | 'folder';

export interface FsNode {
  id: string;
  name: string;
  type: FsNodeType;
  content?: string;
  parentId: string | null;
  updatedAt: number;
}

export interface FsState {
  nodes: Record<string, FsNode>;
}

export const ROOT_ID = 'root';

export class FsError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FsError';
  }
}

export function createEmptyFs(): FsState {
  const now = Date.now();
  return {
    nodes: {
      [ROOT_ID]: { id: ROOT_ID, name: '', type: 'folder', parentId: null, updatedAt: now },
    },
  };
}

export function getNode(state: FsState, id: string): FsNode | undefined {
  return state.nodes[id];
}

export function getChildren(state: FsState, parentId: string): FsNode[] {
  return Object.values(state.nodes)
    .filter((node) => node.parentId === parentId)
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
}

export function getPath(state: FsState, id: string): string {
  const parts: string[] = [];
  let current = state.nodes[id];
  const seen = new Set<string>();
  while (current && current.parentId !== null && !seen.has(current.id)) {
    seen.add(current.id);
    parts.unshift(current.name);
    current = state.nodes[current.parentId];
  }
  return `/${parts.join('/')}`;
}

export function validateName(name: string): void {
  if (!name || name === '.' || name === '..' || name.includes('/') || name.includes('\0')) {
    throw new FsError(`Invalid name: ${name || '(empty)'}`);
  }
}

export function resolvePath(state: FsState, cwdId: string, input: string): string | null {
  const expanded = input === '~' || input.startsWith('~/') ? `/${input.slice(2)}` : input;
  let currentId = expanded.startsWith('/') ? ROOT_ID : cwdId;
  if (!state.nodes[currentId]) return null;

  for (const segment of expanded.split('/')) {
    if (!segment || segment === '.') continue;
    if (segment === '..') {
      const parentId = state.nodes[currentId]?.parentId;
      currentId = parentId ?? ROOT_ID;
      continue;
    }
    const child = getChildren(state, currentId).find(
      (node) => node.name === segment || (node.type === 'file' && node.name === `${segment}.md`),
    );
    if (!child) return null;
    currentId = child.id;
  }
  return currentId;
}

export function requirePath(state: FsState, cwdId: string, input: string): string {
  const id = resolvePath(state, cwdId, input);
  if (!id) throw new FsError(`No such file or directory: ${input}`);
  return id;
}

export function createNode(
  state: FsState,
  parentId: string,
  name: string,
  type: FsNodeType,
  content = '',
): { state: FsState; node: FsNode } {
  validateName(name);
  const parent = state.nodes[parentId];
  if (!parent || parent.type !== 'folder') throw new FsError('Parent folder does not exist');
  if (getChildren(state, parentId).some((child) => child.name === name)) {
    throw new FsError(`Already exists: ${name}`);
  }
  const node: FsNode = {
    id: `n-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    type,
    content: type === 'file' ? content : undefined,
    parentId,
    updatedAt: Date.now(),
  };
  return {
    state: { nodes: { ...state.nodes, [node.id]: node } },
    node,
  };
}

export function writeFile(state: FsState, id: string, content: string): FsState {
  const node = state.nodes[id];
  if (!node || node.type !== 'file') throw new FsError('File does not exist');
  if (node.content === content) return state;
  return {
    nodes: { ...state.nodes, [id]: { ...node, content, updatedAt: Date.now() } },
  };
}

export function renameNode(state: FsState, id: string, newName: string): FsState {
  validateName(newName);
  const node = state.nodes[id];
  if (!node) throw new FsError('No such file or directory');
  if (node.parentId === null) throw new FsError('Cannot rename root');
  if (
    getChildren(state, node.parentId).some((child) => child.id !== id && child.name === newName)
  ) {
    throw new FsError(`Already exists: ${newName}`);
  }
  return {
    nodes: { ...state.nodes, [id]: { ...node, name: newName, updatedAt: Date.now() } },
  };
}

export function deleteNode(state: FsState, id: string): FsState {
  const node = state.nodes[id];
  if (!node) throw new FsError('No such file or directory');
  if (node.parentId === null) throw new FsError('Cannot delete root');
  const nodes = { ...state.nodes };
  const removeRecursive = (targetId: string) => {
    delete nodes[targetId];
    for (const child of getChildren(state, targetId)) removeRecursive(child.id);
  };
  removeRecursive(id);
  return { nodes };
}

export function isDescendant(state: FsState, id: string, ancestorId: string): boolean {
  let current = state.nodes[id];
  const seen = new Set<string>();
  while (current && current.parentId !== null && !seen.has(current.id)) {
    seen.add(current.id);
    if (current.parentId === ancestorId) return true;
    current = state.nodes[current.parentId];
  }
  return false;
}

export function moveNode(state: FsState, id: string, newParentId: string): FsState {
  const node = state.nodes[id];
  const parent = state.nodes[newParentId];
  if (!node || !parent || parent.type !== 'folder') throw new FsError('Invalid destination');
  if (node.parentId === null) throw new FsError('Cannot move root');
  if (id === newParentId || isDescendant(state, newParentId, id)) {
    throw new FsError('Cannot move a folder into itself');
  }
  if (getChildren(state, newParentId).some((child) => child.name === node.name)) {
    throw new FsError(`Already exists: ${node.name}`);
  }
  return {
    nodes: { ...state.nodes, [id]: { ...node, parentId: newParentId, updatedAt: Date.now() } },
  };
}

export function copyNode(
  state: FsState,
  id: string,
  newParentId: string,
): { state: FsState; node: FsNode } {
  const source = state.nodes[id];
  const parent = state.nodes[newParentId];
  if (!source || !parent || parent.type !== 'folder') throw new FsError('Invalid destination');
  if (id === newParentId || isDescendant(state, newParentId, id)) {
    throw new FsError('Cannot copy a folder into itself');
  }
  let next = state;
  let name = source.name;
  let suffix = 1;
  while (getChildren(next, newParentId).some((child) => child.name === name)) {
    const dot = source.name.lastIndexOf('.');
    name =
      dot > 0
        ? `${source.name.slice(0, dot)}-copy${suffix}${source.name.slice(dot)}`
        : `${source.name}-copy${suffix}`;
    suffix += 1;
  }
  const created = createNode(next, newParentId, name, source.type, source.content);
  next = created.state;
  if (source.type === 'folder') {
    for (const child of getChildren(state, id)) {
      const copiedChild = copyNode(next, child.id, created.node.id);
      next = copiedChild.state;
    }
  }
  return { state: next, node: created.node };
}

export function matchGlob(name: string, pattern: string): boolean {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]');
  return new RegExp(`^${escaped}$`).test(name);
}

export function expandPathGlob(state: FsState, cwdId: string, pattern: string): string[] {
  if (!/[*?]/.test(pattern)) {
    const id = resolvePath(state, cwdId, pattern);
    return id ? [id] : [];
  }
  const slash = pattern.lastIndexOf('/');
  const dirPattern = slash >= 0 ? pattern.slice(0, slash) || '/' : '.';
  const namePattern = slash >= 0 ? pattern.slice(slash + 1) : pattern;
  const dirId = resolvePath(state, cwdId, dirPattern);
  if (!dirId || state.nodes[dirId]?.type !== 'folder') return [];
  return getChildren(state, dirId)
    .filter((child) => matchGlob(child.name, namePattern))
    .map((child) => child.id);
}

export function createSeedFs(): FsState {
  let state = createEmptyFs();
  const addFolder = (parentId: string, name: string) => {
    const result = createNode(state, parentId, name, 'folder');
    state = result.state;
    return result.node.id;
  };
  const addFile = (parentId: string, name: string, content: string) => {
    const result = createNode(state, parentId, name, 'file', content);
    state = result.state;
    return result.node.id;
  };

  addFile(
    ROOT_ID,
    'README.md',
    `# Dev OS

A keyboard-first browser desktop for developers.

## Try the shell

Open **Terminal** from the dock or press \`Ctrl+K\`, then try:

\`\`\`sh
help
ls -l
cat sample-project/README.md
cd sample-project
tree
grep -n "export" src/main.ts
echo "hello" > notes/greeting.txt
theme nord
\`\`\`

Everything here lives in your browser's IndexedDB and persists across reloads.
`,
  );

  const notes = addFolder(ROOT_ID, 'notes');
  addFile(
    notes,
    'today.md',
    `# Today

- Explore the Dev OS shell
- Edit this note (it autosaves)
- Try \`cat notes/today.md\` in the terminal
`,
  );
  addFile(
    notes,
    'ideas.md',
    `# Ideas

- Wire agent panes to the filesystem in v3
- Add shareable workspace export in v5
`,
  );

  const project = addFolder(ROOT_ID, 'sample-project');
  addFile(
    project,
    'README.md',
    `# Sample project

A tiny demo tree for exploring the file manager, editor, and shell.
`,
  );
  addFile(
    project,
    'package.json',
    `{
  "name": "sample-project",
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite"
  }
}
`,
  );
  addFile(
    project,
    'index.html',
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Sample</title>
  </head>
  <body>
    <h1>Hello from Dev OS</h1>
  </body>
</html>
`,
  );
  const src = addFolder(project, 'src');
  addFile(
    src,
    'main.ts',
    `export function greet(name: string): string {
  return \`Hello, \${name}!\`;
}

console.log(greet('Dev OS'));
`,
  );
  addFile(
    src,
    'styles.css',
    `:root {
  color-scheme: dark;
}

body {
  font-family: system-ui, sans-serif;
}
`,
  );

  return state;
}
