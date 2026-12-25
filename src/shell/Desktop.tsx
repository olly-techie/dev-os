import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { SettingsApp } from '../apps/SettingsApp';
import { CommandPalette } from '../components/CommandPalette';
import { Dock } from '../components/Dock';
import { StatusBar } from '../components/StatusBar';
import { WindowFrame } from '../components/WindowFrame';
import { findShortcut } from '../lib/shortcuts';
import {
  WORKSPACES,
  getFocusedWindow,
  getRunningAppIds,
  getVisibleWindows,
  type AppId,
  type WindowState,
  type WorkspaceId,
} from '../lib/window-manager';
import { useFsStore } from '../store/fs';
import { APP_TITLES, useWindowsStore } from '../store/windows';

const TerminalApp = lazy(() =>
  import('../apps/TerminalApp').then((module) => ({ default: module.TerminalApp })),
);
const EditorApp = lazy(() =>
  import('../apps/EditorApp').then((module) => ({ default: module.EditorApp })),
);
const FilesApp = lazy(() =>
  import('../apps/FilesApp').then((module) => ({ default: module.FilesApp })),
);
const NotesApp = lazy(() =>
  import('../apps/NotesApp').then((module) => ({ default: module.NotesApp })),
);
const PreviewApp = lazy(() =>
  import('../apps/PreviewApp').then((module) => ({ default: module.PreviewApp })),
);

function renderApp(win: WindowState) {
  switch (win.appId) {
    case 'settings':
      return <SettingsApp />;
    case 'terminal':
      return <TerminalApp />;
    case 'editor':
      return <EditorApp windowId={win.id} initialFileId={win.fileId} />;
    case 'files':
      return <FilesApp initialFileId={win.fileId} />;
    case 'notes':
      return <NotesApp initialFileId={win.fileId} />;
    case 'preview':
      return <PreviewApp initialFileId={win.fileId} />;
  }
}

export function Desktop() {
  const state = useWindowsStore();
  const nodes = useFsStore((s) => s.nodes);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const desktopRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = desktopRef.current;
    if (!element) return;
    const updateBounds = () => {
      useWindowsStore
        .getState()
        .setBounds({ width: element.clientWidth, height: element.clientHeight });
    };
    updateBounds();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateBounds);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const paletteHotkey =
        (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k';
      const shortcut = findShortcut(event, paletteHotkey);

      if (shortcut?.id === 'palette') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
        return;
      }
      if (event.key === 'Escape' && paletteOpen) {
        event.preventDefault();
        setPaletteOpen(false);
        return;
      }
      if (paletteOpen || !shortcut) return;

      event.preventDefault();
      const store = useWindowsStore.getState();
      switch (shortcut.id) {
        case 'ws-1':
          store.switchWorkspace('1');
          break;
        case 'ws-2':
          store.switchWorkspace('2');
          break;
        case 'ws-3':
          store.switchWorkspace('3');
          break;
        case 'ws-4':
          store.switchWorkspace('4');
          break;
        case 'ws-prev':
          store.cycleWorkspace(-1);
          break;
        case 'ws-next':
          store.cycleWorkspace(1);
          break;
        case 'snap-left':
          store.snapFocusedWindow('left');
          break;
        case 'snap-right':
          store.snapFocusedWindow('right');
          break;
        case 'maximize':
          store.maximizeFocusedWindow();
          break;
        case 'minimize':
          store.minimizeFocusedWindow();
          break;
        case 'close':
          store.closeFocusedWindow();
          break;
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paletteOpen]);

  const visibleWindows = getVisibleWindows(state);
  const focused = getFocusedWindow(state);
  const runningApps: AppId[] = getRunningAppIds(state);
  const workspaceCounts = Object.fromEntries(
    WORKSPACES.map((ws) => [ws, state.windows.filter((w) => w.workspace === ws).length]),
  ) as Record<WorkspaceId, number>;

  function windowTitle(win: WindowState): string | undefined {
    if ((win.appId === 'editor' || win.appId === 'preview') && win.fileId) {
      const file = nodes[win.fileId];
      if (file) return `${file.name} — ${APP_TITLES[win.appId]}`;
    }
    return APP_TITLES[win.appId];
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-base">
      <StatusBar
        activeWorkspace={state.activeWorkspace}
        focusedTitle={focused ? windowTitle(focused) : undefined}
        workspaceCounts={workspaceCounts}
        onSwitchWorkspace={(ws) => state.switchWorkspace(ws)}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      <main
        ref={desktopRef}
        aria-label="Desktop"
        className="desktop-grid relative min-h-0 flex-1 overflow-hidden"
        onPointerDown={(event) => {
          if (event.target === event.currentTarget && paletteOpen) setPaletteOpen(false);
        }}
      >
        {visibleWindows.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <p className="font-mono text-xs text-muted/80">
              Press <kbd className="rounded-[2px] border border-line px-1.5 py-0.5">Ctrl+K</kbd> for
              commands, or launch an app from the dock
            </p>
          </div>
        )}

        {visibleWindows.map((win) => (
          <WindowFrame
            key={win.id}
            window={win}
            title={windowTitle(win)}
            onFocus={state.focusWindow}
            onMove={state.moveWindow}
            onResize={state.resizeWindow}
            onMinimize={state.minimizeWindow}
            onToggleMaximize={state.toggleMaximize}
            onClose={state.closeWindow}
          >
            <Suspense
              fallback={
                <div className="p-4 font-mono text-xs text-muted">
                  Loading {APP_TITLES[win.appId]}…
                </div>
              }
            >
              {renderApp(win)}
            </Suspense>
          </WindowFrame>
        ))}
      </main>

      <Dock
        runningApps={runningApps}
        onLaunch={(appId) => state.openApp(appId)}
        onOpenPalette={() => setPaletteOpen(true)}
      />

      {paletteOpen && <CommandPalette onClose={() => setPaletteOpen(false)} />}
    </div>
  );
}
