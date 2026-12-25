import { useState, type KeyboardEvent } from 'react';
import { ROOT_ID, type FsNode, type FsNodeType, getChildren, getPath } from '../lib/fs';
import { useFsStore } from '../store/fs';
import { useWindowsStore } from '../store/windows';

interface FilesAppProps {
  initialFileId?: string;
}

export function FilesApp({ initialFileId }: FilesAppProps) {
  const nodes = useFsStore((s) => s.nodes);
  const createNode = useFsStore((s) => s.createNode);
  const renameNode = useFsStore((s) => s.renameNode);
  const deleteNode = useFsStore((s) => s.deleteNode);
  const openApp = useWindowsStore((s) => s.openApp);

  const [selectedId, setSelectedId] = useState<string>(initialFileId ?? ROOT_ID);
  const [expanded, setExpanded] = useState<Set<string>>(() => {
    const fs = { nodes };
    const initial = new Set<string>([ROOT_ID]);
    const notes = getChildren(fs, ROOT_ID).find((n) => n.name === 'notes');
    if (notes) initial.add(notes.id);
    return initial;
  });
  const [mode, setMode] = useState<'create-file' | 'create-folder' | 'rename' | 'delete' | null>(
    null,
  );
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fs = { nodes };
  const selected: FsNode | undefined = nodes[selectedId];
  const selectedPath = selected ? getPath(fs, selected.id) : '/';

  function toggleFolder(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function startCreate(type: FsNodeType) {
    const parentId = selected?.type === 'folder' ? selected.id : (selected?.parentId ?? ROOT_ID);
    if (parentId) {
      setExpanded((prev) => new Set(prev).add(parentId));
    }
    setSelectedId(parentId);
    setDraft('');
    setError(null);
    setMode(type === 'file' ? 'create-file' : 'create-folder');
  }

  function submitDraft() {
    if (!mode) return;
    try {
      if (mode === 'create-file' || mode === 'create-folder') {
        const parentId =
          selected?.type === 'folder' ? selected.id : (selected?.parentId ?? ROOT_ID);
        const created = createNode(
          parentId,
          draft.trim(),
          mode === 'create-file' ? 'file' : 'folder',
        );
        setSelectedId(created.id);
        if (created.type === 'folder') setExpanded((prev) => new Set(prev).add(created.id));
      } else if (mode === 'rename') {
        renameNode(selectedId, draft.trim());
      }
      setMode(null);
      setError(null);
    } catch (caught) {
      setError((caught as Error).message);
    }
  }

  function confirmDelete() {
    try {
      deleteNode(selectedId);
      setSelectedId(selected?.parentId ?? ROOT_ID);
      setMode(null);
      setError(null);
    } catch (caught) {
      setError((caught as Error).message);
    }
  }

  function handleRowKey(event: KeyboardEvent<HTMLButtonElement>, node: FsNode) {
    if (event.key === 'Enter') {
      if (node.type === 'folder') toggleFolder(node.id);
      else openApp('editor', { fileId: node.id });
    }
  }

  function renderTree(parentId: string, depth: number) {
    return getChildren(fs, parentId).map((node) => {
      const isOpen = expanded.has(node.id);
      return (
        <div key={node.id}>
          <button
            type="button"
            aria-label={`${node.type === 'folder' ? 'Folder' : 'File'} ${getPath(fs, node.id)}`}
            aria-pressed={selectedId === node.id}
            className={`flex w-full items-center gap-1.5 py-1 pr-2 text-left font-mono text-xs ${
              selectedId === node.id ? 'bg-accent text-accent-ink' : 'text-ink hover:bg-surface'
            }`}
            style={{ paddingLeft: `${depth * 14 + 8}px` }}
            onClick={() => {
              setSelectedId(node.id);
              if (node.type === 'folder') toggleFolder(node.id);
            }}
            onDoubleClick={() => {
              if (node.type === 'folder') toggleFolder(node.id);
              else openApp('editor', { fileId: node.id });
            }}
            onKeyDown={(event) => handleRowKey(event, node)}
          >
            <span aria-hidden="true" className="w-3 text-muted">
              {node.type === 'folder' ? (isOpen ? '▾' : '▸') : '·'}
            </span>
            <span aria-hidden="true">{node.type === 'folder' ? '▣' : '▤'}</span>
            <span className="truncate">{node.name}</span>
          </button>
          {node.type === 'folder' && isOpen && renderTree(node.id, depth + 1)}
        </div>
      );
    });
  }

  return (
    <div className="flex h-full flex-col text-xs">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-elevated px-2 py-1.5">
        <button
          type="button"
          className="rounded-[2px] border border-line px-2 py-1 font-mono hover:border-line-strong"
          onClick={() => startCreate('file')}
        >
          + File
        </button>
        <button
          type="button"
          className="rounded-[2px] border border-line px-2 py-1 font-mono hover:border-line-strong"
          onClick={() => startCreate('folder')}
        >
          + Folder
        </button>
        <button
          type="button"
          disabled={!selected || selected.parentId === null}
          className="rounded-[2px] border border-line px-2 py-1 font-mono hover:border-line-strong disabled:opacity-40"
          onClick={() => {
            setDraft(selected?.name ?? '');
            setError(null);
            setMode('rename');
          }}
        >
          Rename
        </button>
        <button
          type="button"
          disabled={!selected || selected.parentId === null}
          className="rounded-[2px] border border-line px-2 py-1 font-mono text-danger hover:border-danger disabled:opacity-40"
          onClick={() => {
            setError(null);
            setMode('delete');
          }}
        >
          Delete
        </button>
        {selected?.type === 'file' && (
          <>
            <button
              type="button"
              className="rounded-[2px] border border-line px-2 py-1 font-mono hover:border-line-strong"
              onClick={() => openApp('editor', { fileId: selected.id })}
            >
              Edit
            </button>
            <button
              type="button"
              className="rounded-[2px] border border-line px-2 py-1 font-mono hover:border-line-strong"
              onClick={() => openApp('preview', { fileId: selected.id })}
            >
              Preview
            </button>
          </>
        )}
      </div>

      {(mode === 'create-file' || mode === 'create-folder' || mode === 'rename') && (
        <form
          className="flex items-center gap-2 border-b border-line bg-surface px-2 py-1.5 font-mono"
          onSubmit={(event) => {
            event.preventDefault();
            submitDraft();
          }}
        >
          <label htmlFor="fs-draft" className="text-muted">
            {mode === 'rename' ? 'Rename to' : 'Name'}
          </label>
          <input
            id="fs-draft"
            autoFocus
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            className="min-w-0 flex-1 rounded-[2px] border border-line bg-base px-2 py-1 text-ink"
            placeholder="filename.md"
          />
          <button type="submit" className="rounded-[2px] bg-accent px-2 py-1 text-accent-ink">
            Save
          </button>
          <button
            type="button"
            className="rounded-[2px] border border-line px-2 py-1 text-muted"
            onClick={() => setMode(null)}
          >
            Cancel
          </button>
        </form>
      )}

      {mode === 'delete' && selected && (
        <div className="flex items-center gap-2 border-b border-line bg-surface px-2 py-1.5 font-mono text-danger">
          <span className="truncate">Delete {getPath(fs, selected.id)}?</span>
          <button
            type="button"
            className="rounded-[2px] bg-danger px-2 py-1 text-accent-ink"
            onClick={confirmDelete}
          >
            Confirm
          </button>
          <button
            type="button"
            className="rounded-[2px] border border-line px-2 py-1 text-muted"
            onClick={() => setMode(null)}
          >
            Cancel
          </button>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="border-b border-line bg-danger/15 px-2 py-1 font-mono text-danger"
        >
          {error}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-auto py-1">{renderTree(ROOT_ID, 0)}</div>

      <div className="truncate border-t border-line bg-elevated px-2 py-1 font-mono text-[11px] text-muted">
        {selectedPath}
        {selected?.type === 'file' ? ` · ${(selected.content ?? '').length} bytes` : ''}
      </div>
    </div>
  );
}
