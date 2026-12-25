import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '../lib/persistence';
import {
  APP_IDS,
  DEFAULT_DESKTOP_BOUNDS,
  type AppId,
  type DesktopBounds,
  type Rect,
  type ResizeEdge,
  type WindowManagerState,
  type WorkspaceId,
  closeAllWindows as closeAllWindowsPure,
  closeWindow as closeWindowPure,
  createInitialWindowManagerState,
  cycleWorkspace as cycleWorkspacePure,
  focusWindow as focusWindowPure,
  getFocusedWindow,
  minimizeWindow as minimizeWindowPure,
  moveWindow as moveWindowPure,
  openWindow as openWindowPure,
  resizeWindow as resizeWindowPure,
  setWindowFile as setWindowFilePure,
  snapWindow as snapWindowPure,
  switchWorkspace as switchWorkspacePure,
  toggleMaximize as toggleMaximizePure,
} from '../lib/window-manager';

export const APP_TITLES: Record<AppId, string> = {
  settings: 'Settings',
  terminal: 'Terminal',
  editor: 'Editor',
  files: 'Files',
  notes: 'Notes',
  preview: 'Preview',
};

interface WindowsActions {
  openApp: (appId: AppId, options?: { fileId?: string; workspace?: WorkspaceId }) => void;
  setWindowFile: (id: string, fileId: string | undefined) => void;
  closeWindow: (id: string) => void;
  focusWindow: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  resizeWindow: (id: string, edge: ResizeEdge, deltaX: number, deltaY: number, start: Rect) => void;
  minimizeWindow: (id: string) => void;
  toggleMaximize: (id: string) => void;
  snapWindow: (id: string, side: 'left' | 'right') => void;
  switchWorkspace: (workspace: WorkspaceId) => void;
  cycleWorkspace: (direction: 1 | -1) => void;
  closeFocusedWindow: () => void;
  minimizeFocusedWindow: () => void;
  maximizeFocusedWindow: () => void;
  snapFocusedWindow: (side: 'left' | 'right') => void;
  closeAllWindows: () => void;
  resetLayout: () => void;
  setBounds: (bounds: DesktopBounds) => void;
}

export type WindowsStore = WindowManagerState & { bounds: DesktopBounds } & WindowsActions;

function resizeFromEdge(rect: Rect, edge: ResizeEdge, dx: number, dy: number): Rect {
  let { x, y, w, h } = rect;
  if (edge.includes('e')) w += dx;
  if (edge.includes('s')) h += dy;
  if (edge.includes('w')) {
    x += dx;
    w -= dx;
  }
  if (edge.includes('n')) {
    y += dy;
    h -= dy;
  }
  return { x, y, w, h };
}

export const useWindowsStore = create<WindowsStore>()(
  persist(
    (set, get) => ({
      ...createInitialWindowManagerState(),
      bounds: DEFAULT_DESKTOP_BOUNDS,

      openApp: (appId, options) =>
        set((state) =>
          openWindowPure(
            state,
            appId,
            APP_TITLES[appId],
            state.bounds,
            options?.workspace ?? state.activeWorkspace,
            options?.fileId,
          ),
        ),
      setWindowFile: (id, fileId) => set((state) => setWindowFilePure(state, id, fileId)),
      closeWindow: (id) => set((state) => closeWindowPure(state, id)),
      focusWindow: (id) => set((state) => focusWindowPure(state, id)),
      moveWindow: (id, x, y) => set((state) => moveWindowPure(state, id, x, y, state.bounds)),
      resizeWindow: (id, edge, dx, dy, start) =>
        set((state) =>
          resizeWindowPure(state, id, resizeFromEdge(start, edge, dx, dy), state.bounds),
        ),
      minimizeWindow: (id) => set((state) => minimizeWindowPure(state, id)),
      toggleMaximize: (id) => set((state) => toggleMaximizePure(state, id, state.bounds)),
      snapWindow: (id, side) => set((state) => snapWindowPure(state, id, side, state.bounds)),
      switchWorkspace: (workspace) => set((state) => switchWorkspacePure(state, workspace)),
      cycleWorkspace: (direction) => set((state) => cycleWorkspacePure(state, direction)),
      closeFocusedWindow: () => {
        const focused = getFocusedWindow(get());
        if (focused) get().closeWindow(focused.id);
      },
      minimizeFocusedWindow: () => {
        const focused = getFocusedWindow(get());
        if (focused) get().minimizeWindow(focused.id);
      },
      maximizeFocusedWindow: () => {
        const focused = getFocusedWindow(get());
        if (focused) get().toggleMaximize(focused.id);
      },
      snapFocusedWindow: (side) => {
        const focused = getFocusedWindow(get());
        if (focused) get().snapWindow(focused.id, side);
      },
      closeAllWindows: () => set((state) => closeAllWindowsPure(state)),
      resetLayout: () => set(createInitialWindowManagerState()),
      setBounds: (bounds) => set({ bounds }),
    }),
    {
      name: 'dev-os-windows',
      storage: createJSONStorage(() => idbStorage),
      partialize: (state) => ({
        windows: state.windows,
        activeWorkspace: state.activeWorkspace,
        nextZ: state.nextZ,
      }),
      merge: (persisted, current) => {
        const saved = persisted as Partial<WindowManagerState> | undefined;
        return {
          ...current,
          ...saved,
          windows: Array.isArray(saved?.windows)
            ? saved.windows.filter((w) => APP_IDS.includes(w.appId))
            : current.windows,
        };
      },
    },
  ),
);
