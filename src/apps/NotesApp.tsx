import { useEffect, useRef, useState } from 'react';
import { ROOT_ID, getChildren, getPath } from '../lib/fs';
import { useFsStore } from '../store/fs';

interface NotesAppProps {
  initialFileId?: string;
}

const AUTOSAVE_MS = 400;

export function NotesApp({ initialFileId }: NotesAppProps) {
  const nodes = useFsStore((s) => s.nodes);
  const createNode = useFsStore((s) => s.createNode);
  const writeFile = useFsStore((s) => s.writeFile);

  const fs = { nodes };
  const notesFolder = getChildren(fs, ROOT_ID).find(
    (node) => node.name === 'notes' && node.type === 'folder',
  );
  const notes = notesFolder ? getChildren(fs, notesFolder.id).filter((n) => n.type === 'file') : [];
  const [activeId, setActiveId] = useState<string | undefined>(() =>
    initialFileId && nodes[initialFileId] ? initialFileId : notes[0]?.id,
  );
  const active = activeId ? nodes[activeId] : undefined;
  const [draft, setDraft] = useState(active?.content ?? '');
  const [saved, setSaved] = useState(true);
  const draftRef = useRef(draft);
  const activeRef = useRef(active);
  draftRef.current = draft;
  activeRef.current = active;

  useEffect(() => {
    setDraft(activeRef.current?.content ?? '');
    setSaved(true);
    // Resync on note switch; an external write while typing is resolved on next autosave.
  }, [active?.id]);

  useEffect(() => {
    const file = activeRef.current;
    if (!file || draft === (file.content ?? '')) return;
    setSaved(false);
    const timer = window.setTimeout(() => {
      writeFile(file.id, draft);
      setSaved(true);
    }, AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [draft, active?.id, active?.content, writeFile]);

  useEffect(
    () => () => {
      const current = activeRef.current;
      if (current && draftRef.current !== (current.content ?? '')) {
        writeFile(current.id, draftRef.current);
      }
    },
    [writeFile],
  );

  function createNote() {
    if (!notesFolder) return;
    const existing = new Set(notes.map((note) => note.name));
    let index = 1;
    while (existing.has(`note-${index}.md`)) index += 1;
    const created = createNode(notesFolder.id, `note-${index}.md`, 'file', `# Note ${index}\n\n`);
    setActiveId(created.id);
    setDraft(created.content ?? '');
    setSaved(true);
  }

  if (!notesFolder) {
    return (
      <div className="p-5 font-mono text-xs text-muted">
        The notes folder was deleted. Recreate it from the Files app.
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 text-xs">
      <aside className="flex w-40 shrink-0 flex-col border-r border-line bg-elevated">
        <div className="flex items-center justify-between border-b border-line px-2 py-1.5">
          <span className="font-mono text-[11px] uppercase tracking-wider text-muted">Notes</span>
          <button
            type="button"
            aria-label="New note"
            title="New note"
            className="rounded-[2px] border border-line px-1.5 font-mono text-ink hover:border-line-strong"
            onClick={createNote}
          >
            +
          </button>
        </div>
        <ul className="min-h-0 flex-1 overflow-auto">
          {notes.map((note) => (
            <li key={note.id}>
              <button
                type="button"
                aria-pressed={activeId === note.id}
                className={`w-full truncate px-2 py-1.5 text-left font-mono ${
                  activeId === note.id ? 'bg-accent text-accent-ink' : 'text-ink hover:bg-surface'
                }`}
                onClick={() => {
                  setActiveId(note.id);
                  setDraft(note.content ?? '');
                  setSaved(true);
                }}
              >
                {note.name}
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-line bg-elevated px-2 py-1.5 font-mono text-[11px]">
          <span className="truncate text-ink">
            {active ? getPath(fs, active.id) : 'No note selected'}
          </span>
          <span className={saved ? 'text-muted' : 'text-warning'}>
            {saved ? 'saved' : 'saving…'}
          </span>
        </div>
        {active ? (
          <textarea
            aria-label={`Edit ${active.name}`}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            spellCheck={false}
            className="min-h-0 flex-1 resize-none bg-panel p-3 font-mono text-xs leading-relaxed text-ink outline-none"
          />
        ) : (
          <p className="p-4 font-mono text-muted">Create a note with the + button.</p>
        )}
      </div>
    </div>
  );
}
