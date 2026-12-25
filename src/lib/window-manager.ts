export const WORKSPACES = ['1', '2', '3', '4'] as const;
export type WorkspaceId = (typeof WORKSPACES)[number];

export const APP_IDS = ['settings', 'terminal', 'editor', 'files', 'notes', 'preview'] as const;
export type AppId = (typeof APP_IDS)[number];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface DesktopBounds {
  width: number;
  height: number;
}

export interface WindowState extends Rect {
  id: string;
  appId: AppId;
  title: string;
  workspace: WorkspaceId;
  z: number;
  minimized: boolean;
  maximized: boolean;
  focused: boolean;
  restoreRect?: Rect;
  fileId?: string;
}

export interface WindowManagerState {
  windows: WindowState[];
  activeWorkspace: WorkspaceId;
  nextZ: number;
}

export type ResizeEdge = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';

export const MIN_WINDOW_WIDTH = 320;
export const MIN_WINDOW_HEIGHT = 220;
export const DEFAULT_DESKTOP_BOUNDS: DesktopBounds = { width: 1280, height: 720 };

const CASCADE_STEP = 28;

export function isWorkspaceId(value: string): value is WorkspaceId {
  return (WORKSPACES as readonly string[]).includes(value);
}

export function clampRect(rect: Rect, bounds: DesktopBounds): Rect {
  const w = Math.max(Math.min(MIN_WINDOW_WIDTH, bounds.width), Math.min(rect.w, bounds.width));
  const h = Math.max(Math.min(MIN_WINDOW_HEIGHT, bounds.height), Math.min(rect.h, bounds.height));
  const x = Math.min(Math.max(0, Math.round(rect.x)), Math.max(0, bounds.width - w));
  const y = Math.min(Math.max(0, Math.round(rect.y)), Math.max(0, bounds.height - h));
  return { x, y, w: Math.round(w), h: Math.round(h) };
}

function focusTopmost(state: WindowManagerState, workspace: WorkspaceId): WindowManagerState {
  const visible = state.windows
    .filter((w) => w.workspace === workspace && !w.minimized)
    .sort((a, b) => b.z - a.z);
  const topId = visible[0]?.id;
  return {
    ...state,
    windows: state.windows.map((w) => ({ ...w, focused: w.id === topId })),
  };
}

export function openWindow(
  state: WindowManagerState,
  appId: AppId,
  title: string,
  bounds: DesktopBounds = DEFAULT_DESKTOP_BOUNDS,
  workspace: WorkspaceId = state.activeWorkspace,
  fileId?: string,
): WindowManagerState {
  const existing = state.windows.find((w) => w.appId === appId && w.workspace === workspace);
  if (existing) {
    const z = state.nextZ;
    return {
      ...state,
      nextZ: z + 1,
      windows: state.windows.map((w) =>
        w.id === existing.id
          ? { ...w, minimized: false, focused: true, z, fileId: fileId ?? w.fileId }
          : { ...w, focused: false },
      ),
    };
  }

  const count = state.windows.filter((w) => w.workspace === workspace).length;
  const w = Math.min(680, bounds.width);
  const h = Math.min(460, bounds.height);
  const rect = clampRect(
    {
      x: Math.max(24, Math.round((bounds.width - w) / 2) - 60 + count * CASCADE_STEP),
      y: Math.max(20, Math.round((bounds.height - h) / 2) - 40 + count * CASCADE_STEP),
      w,
      h,
    },
    bounds,
  );
  const z = state.nextZ;
  const window: WindowState = {
    id: `${appId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    appId,
    title,
    ...rect,
    workspace,
    z,
    minimized: false,
    maximized: false,
    focused: true,
    fileId,
  };
  return {
    ...state,
    nextZ: z + 1,
    windows: [...state.windows.map((item) => ({ ...item, focused: false })), window],
  };
}

export function closeWindow(state: WindowManagerState, id: string): WindowManagerState {
  const target = state.windows.find((w) => w.id === id);
  if (!target) return state;
  const windows = state.windows.filter((w) => w.id !== id);
  const next = focusTopmost({ ...state, windows }, target.workspace);
  return target.workspace === next.activeWorkspace
    ? next
    : focusTopmost(next, next.activeWorkspace);
}

export function focusWindow(state: WindowManagerState, id: string): WindowManagerState {
  const target = state.windows.find((w) => w.id === id);
  if (!target || target.minimized) return state;
  const z = state.nextZ;
  return {
    ...state,
    nextZ: z + 1,
    windows: state.windows.map((w) => ({ ...w, focused: w.id === id, z: w.id === id ? z : w.z })),
  };
}

export function moveWindow(
  state: WindowManagerState,
  id: string,
  x: number,
  y: number,
  bounds: DesktopBounds = DEFAULT_DESKTOP_BOUNDS,
): WindowManagerState {
  return {
    ...state,
    windows: state.windows.map((w) =>
      w.id === id ? { ...w, ...clampRect({ ...w, x, y }, bounds) } : w,
    ),
  };
}

export function resizeWindow(
  state: WindowManagerState,
  id: string,
  rect: Rect,
  bounds: DesktopBounds = DEFAULT_DESKTOP_BOUNDS,
): WindowManagerState {
  return {
    ...state,
    windows: state.windows.map((w) =>
      w.id === id
        ? { ...w, ...clampRect(rect, bounds), maximized: false, restoreRect: undefined }
        : w,
    ),
  };
}

export function minimizeWindow(state: WindowManagerState, id: string): WindowManagerState {
  const target = state.windows.find((w) => w.id === id);
  if (!target) return state;
  const windows = state.windows.map((w) =>
    w.id === id ? { ...w, minimized: true, focused: false } : w,
  );
  return focusTopmost({ ...state, windows }, target.workspace);
}

export function toggleMaximize(
  state: WindowManagerState,
  id: string,
  bounds: DesktopBounds = DEFAULT_DESKTOP_BOUNDS,
): WindowManagerState {
  const target = state.windows.find((w) => w.id === id);
  if (!target) return state;
  const windows = state.windows.map((w) => {
    if (w.id !== id) return w;
    if (w.maximized) {
      const restored = clampRect(w.restoreRect ?? { x: 24, y: 20, w: 680, h: 460 }, bounds);
      return { ...w, ...restored, maximized: false, restoreRect: undefined };
    }
    return {
      ...w,
      restoreRect: { x: w.x, y: w.y, w: w.w, h: w.h },
      x: 0,
      y: 0,
      w: bounds.width,
      h: bounds.height,
      maximized: true,
    };
  });
  return { ...state, windows };
}

export function snapWindow(
  state: WindowManagerState,
  id: string,
  side: 'left' | 'right',
  bounds: DesktopBounds = DEFAULT_DESKTOP_BOUNDS,
): WindowManagerState {
  const target = state.windows.find((w) => w.id === id);
  if (!target) return state;
  const w = Math.floor(bounds.width / 2);
  const rect = clampRect({ x: side === 'left' ? 0 : w, y: 0, w, h: bounds.height }, bounds);
  return {
    ...state,
    windows: state.windows.map((item) =>
      item.id === id
        ? {
            ...item,
            ...rect,
            minimized: false,
            maximized: false,
            restoreRect: item.maximized
              ? item.restoreRect
              : { x: item.x, y: item.y, w: item.w, h: item.h },
          }
        : item,
    ),
  };
}

export function switchWorkspace(
  state: WindowManagerState,
  workspace: WorkspaceId,
): WindowManagerState {
  return focusTopmost({ ...state, activeWorkspace: workspace }, workspace);
}

export function cycleWorkspace(state: WindowManagerState, direction: 1 | -1): WindowManagerState {
  const index = WORKSPACES.indexOf(state.activeWorkspace);
  const next = (index + direction + WORKSPACES.length) % WORKSPACES.length;
  return switchWorkspace(state, WORKSPACES[next]);
}

export function closeAllWindows(state: WindowManagerState): WindowManagerState {
  return { ...state, windows: [] };
}

export function getFocusedWindow(state: WindowManagerState): WindowState | undefined {
  return state.windows.find(
    (w) => w.workspace === state.activeWorkspace && w.focused && !w.minimized,
  );
}

export function getVisibleWindows(state: WindowManagerState): WindowState[] {
  return state.windows
    .filter((w) => w.workspace === state.activeWorkspace && !w.minimized)
    .sort((a, b) => a.z - b.z);
}

export function getRunningAppIds(state: WindowManagerState, workspace?: WorkspaceId): AppId[] {
  const scope = workspace ?? state.activeWorkspace;
  return [...new Set(state.windows.filter((w) => w.workspace === scope).map((w) => w.appId))];
}

export function setWindowFile(
  state: WindowManagerState,
  id: string,
  fileId: string | undefined,
): WindowManagerState {
  return {
    ...state,
    windows: state.windows.map((w) => (w.id === id ? { ...w, fileId } : w)),
  };
}

export function createInitialWindowManagerState(): WindowManagerState {
  return { windows: [], activeWorkspace: '1', nextZ: 1 };
}
