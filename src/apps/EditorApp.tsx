import { useEffect, useRef, useState } from 'react';
import * as monaco from 'monaco-editor';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import JsonWorker from 'monaco-editor/language/json/json.worker?worker';
import CssWorker from 'monaco-editor/language/css/css.worker?worker';
import HtmlWorker from 'monaco-editor/language/html/html.worker?worker';
import TsWorker from 'monaco-editor/language/typescript/ts.worker?worker';
import { ROOT_ID, type FsState, getChildren, getPath } from '../lib/fs';
import { THEME_COLORS } from '../lib/theme-colors';
import { useFsStore } from '../store/fs';
import { useSettingsStore } from '../store/settings';
import { useWindowsStore } from '../store/windows';

const AUTOSAVE_MS = 400;

(self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === 'json') return new JsonWorker();
    if (label === 'css' || label === 'scss' || label === 'less') return new CssWorker();
    if (label === 'html' || label === 'handlebars' || label === 'razor') return new HtmlWorker();
    if (label === 'typescript' || label === 'javascript') return new TsWorker();
    return new EditorWorker();
  },
};

for (const [id, colors] of Object.entries(THEME_COLORS) as [
  keyof typeof THEME_COLORS,
  (typeof THEME_COLORS)[keyof typeof THEME_COLORS],
][]) {
  monaco.editor.defineTheme(`dev-os-${id}`, {
    base: colors.base,
    inherit: true,
    rules: [],
    colors: {
      'editor.background': colors.bg,
      'editor.foreground': colors.fg,
      'editorLineNumber.foreground': `${colors.fg}66`,
      'editorCursor.foreground': colors.accent,
      'editor.selectionBackground': `${colors.accent}44`,
      'editor.lineHighlightBackground': `${colors.fg}0d`,
    },
  });
}

function languageForFile(name: string): string {
  const ext = name.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'ts':
    case 'mts':
      return 'typescript';
    case 'tsx':
      return 'typescript';
    case 'js':
    case 'mjs':
    case 'cjs':
      return 'javascript';
    case 'jsx':
      return 'javascript';
    case 'json':
      return 'json';
    case 'css':
      return 'css';
    case 'html':
    case 'htm':
      return 'html';
    case 'md':
    case 'markdown':
      return 'markdown';
    default:
      return 'plaintext';
  }
}

function flattenFiles(fs: FsState, parentId: string): { id: string; path: string; name: string }[] {
  return getChildren(fs, parentId).flatMap((node) =>
    node.type === 'folder'
      ? flattenFiles(fs, node.id)
      : [{ id: node.id, path: getPath(fs, node.id), name: node.name }],
  );
}

interface EditorAppProps {
  windowId: string;
  initialFileId?: string;
}

export function EditorApp({ windowId, initialFileId }: EditorAppProps) {
  const nodes = useFsStore((s) => s.nodes);
  const writeFile = useFsStore((s) => s.writeFile);
  const theme = useSettingsStore((s) => s.theme);
  const setWindowFile = useWindowsStore((s) => s.setWindowFile);
  const openApp = useWindowsStore((s) => s.openApp);

  const files = flattenFiles({ nodes }, ROOT_ID);
  const [activeId, setActiveId] = useState<string | undefined>(() =>
    initialFileId && nodes[initialFileId] ? initialFileId : files[0]?.id,
  );
  const active = activeId ? nodes[activeId] : undefined;
  const [status, setStatus] = useState<'saved' | 'saving…'>('saved');

  const hostRef = useRef<HTMLDivElement>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const activeIdRef = useRef(activeId);
  const activeRef = useRef(active);
  const dirtyRef = useRef(false);
  const saveTimerRef = useRef<number | undefined>(undefined);
  const writeFileRef = useRef(writeFile);
  activeIdRef.current = activeId;
  activeRef.current = active;
  writeFileRef.current = writeFile;

  function saveNow() {
    const editor = editorRef.current;
    const id = activeIdRef.current;
    if (!editor || !id) return;
    if (saveTimerRef.current !== undefined) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = undefined;
    dirtyRef.current = false;
    writeFileRef.current(id, editor.getValue());
    setStatus('saved');
  }

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const editor = monaco.editor.create(host, {
      value: '',
      language: 'plaintext',
      theme: `dev-os-${useSettingsStore.getState().theme}`,
      automaticLayout: true,
      fontFamily: "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace",
      fontSize: 13,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      padding: { top: 10 },
      tabSize: 2,
    });
    editorRef.current = editor;

    const change = editor.onDidChangeModelContent(() => {
      dirtyRef.current = true;
      setStatus('saving…');
      if (saveTimerRef.current !== undefined) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(saveNow, AUTOSAVE_MS);
    });
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, saveNow);

    return () => {
      if (saveTimerRef.current !== undefined) window.clearTimeout(saveTimerRef.current);
      if (dirtyRef.current) saveNow();
      change.dispose();
      editor.getModel()?.dispose();
      editor.dispose();
      editorRef.current = null;
    };
  }, []);

  useEffect(() => {
    monaco.editor.setTheme(`dev-os-${theme}`);
  }, [theme]);

  useEffect(() => {
    const editor = editorRef.current;
    const file = activeRef.current;
    if (!editor || !file) return;
    dirtyRef.current = false;
    setStatus('saved');
    const uri = monaco.Uri.parse(`devos:///${file.id}`);
    let model = monaco.editor.getModel(uri);
    if (!model) {
      model = monaco.editor.createModel(file.content ?? '', languageForFile(file.name), uri);
    } else if (model.getValue() !== (file.content ?? '')) {
      model.setValue(file.content ?? '');
    }
    editor.setModel(model);
  }, [active?.id]);

  useEffect(() => {
    const editor = editorRef.current;
    const model = editor?.getModel();
    const file = activeRef.current;
    if (!editor || !model || !file || dirtyRef.current) return;
    const content = file.content ?? '';
    if (model.getValue() !== content) model.setValue(content);
  }, [active?.content]);

  function selectFile(id: string) {
    if (dirtyRef.current) saveNow();
    setWindowFile(windowId, id);
    setActiveId(id);
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-2 border-b border-line bg-elevated px-2 py-1.5 font-mono text-xs">
        <label htmlFor={`editor-file-${windowId}`} className="text-muted">
          File
        </label>
        <select
          id={`editor-file-${windowId}`}
          value={activeId ?? ''}
          onChange={(event) => selectFile(event.target.value)}
          className="min-w-0 flex-1 rounded-[2px] border border-line bg-base px-2 py-1 text-ink"
        >
          {files.map((file) => (
            <option key={file.id} value={file.id}>
              {file.path}
            </option>
          ))}
        </select>
        <span className={status === 'saved' ? 'text-muted' : 'text-warning'}>{status}</span>
        {active && (
          <button
            type="button"
            className="rounded-[2px] border border-line px-2 py-1 text-muted hover:border-line-strong hover:text-ink"
            onClick={() => openApp('preview', { fileId: active.id })}
          >
            Preview
          </button>
        )}
      </div>
      <div ref={hostRef} className="min-h-0 flex-1" aria-label="Code editor" />
    </div>
  );
}
