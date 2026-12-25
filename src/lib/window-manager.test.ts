import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DESKTOP_BOUNDS,
  MIN_WINDOW_HEIGHT,
  MIN_WINDOW_WIDTH,
  closeWindow,
  createInitialWindowManagerState,
  cycleWorkspace,
  focusWindow,
  getFocusedWindow,
  getVisibleWindows,
  minimizeWindow,
  moveWindow,
  openWindow,
  resizeWindow,
  snapWindow,
  switchWorkspace,
  toggleMaximize,
  type WindowManagerState,
} from './window-manager';

const bounds = DEFAULT_DESKTOP_BOUNDS;

function withSettings(): WindowManagerState {
  return openWindow(createInitialWindowManagerState(), 'settings', 'Settings', bounds);
}

describe('window manager', () => {
  it('opens a focused window and focuses an existing instance of the same app', () => {
    const first = withSettings();
    expect(first.windows).toHaveLength(1);
    expect(first.windows[0]).toMatchObject({ appId: 'settings', focused: true, minimized: false });

    const reopened = openWindow(first, 'settings', 'Settings', bounds);
    expect(reopened.windows).toHaveLength(1);
    expect(reopened.windows[0].z).toBeGreaterThan(first.windows[0].z);
  });

  it('clamps movement inside desktop bounds', () => {
    const state = withSettings();
    const moved = moveWindow(state, state.windows[0].id, -50, -20, bounds);
    expect(moved.windows[0]).toMatchObject({ x: 0, y: 0 });

    const far = moveWindow(state, state.windows[0].id, 9999, 9999, bounds);
    expect(far.windows[0].x + far.windows[0].w).toBeLessThanOrEqual(bounds.width);
    expect(far.windows[0].y + far.windows[0].h).toBeLessThanOrEqual(bounds.height);
  });

  it('enforces minimum size when resizing', () => {
    const state = withSettings();
    const id = state.windows[0].id;
    const small = resizeWindow(state, id, { x: 10, y: 10, w: 10, h: 10 }, bounds);
    expect(small.windows[0].w).toBe(MIN_WINDOW_WIDTH);
    expect(small.windows[0].h).toBe(MIN_WINDOW_HEIGHT);
  });

  it('minimizes and closes windows, transferring focus to the topmost remaining window', () => {
    let state = withSettings();
    // Open a second window of another app in the same workspace.
    state = {
      ...state,
      windows: [
        ...state.windows,
        {
          ...state.windows[0],
          id: 'settings-2',
          z: state.nextZ,
          focused: true,
        },
      ],
      nextZ: state.nextZ + 1,
    };
    state = focusWindow(state, 'settings-2');

    const minimized = minimizeWindow(state, 'settings-2');
    expect(minimized.windows.find((w) => w.id === 'settings-2')?.minimized).toBe(true);
    expect(getFocusedWindow(minimized)?.id).toBe(state.windows[0].id);

    const closed = closeWindow(minimized, state.windows[0].id);
    expect(closed.windows).toHaveLength(1);
    expect(getFocusedWindow(closed)).toBeUndefined();
  });

  it('maximizes and restores the prior rectangle', () => {
    const state = withSettings();
    const id = state.windows[0].id;
    const original = {
      x: state.windows[0].x,
      y: state.windows[0].y,
      w: state.windows[0].w,
      h: state.windows[0].h,
    };

    const maximized = toggleMaximize(state, id, bounds);
    expect(maximized.windows[0]).toMatchObject({
      x: 0,
      y: 0,
      w: bounds.width,
      h: bounds.height,
      maximized: true,
    });

    const restored = toggleMaximize(maximized, id, bounds);
    expect(restored.windows[0]).toMatchObject({ ...original, maximized: false });
    expect(restored.windows[0].restoreRect).toBeUndefined();
  });

  it('snaps to workspace halves', () => {
    const state = withSettings();
    const id = state.windows[0].id;
    const left = snapWindow(state, id, 'left', bounds);
    expect(left.windows[0]).toMatchObject({ x: 0, y: 0, w: bounds.width / 2, h: bounds.height });

    const right = snapWindow(left, id, 'right', bounds);
    expect(right.windows[0]).toMatchObject({ x: bounds.width / 2, y: 0, w: bounds.width / 2 });
  });

  it('keeps layouts separate per workspace and supports cycling', () => {
    const ws1 = withSettings();
    const ws2 = openWindow(ws1, 'settings', 'Settings', bounds, '2');
    expect(ws2.windows).toHaveLength(2);
    expect(getVisibleWindows(ws2)).toHaveLength(1);
    expect(getVisibleWindows(ws2)[0].workspace).toBe('1');

    const switched = switchWorkspace(ws2, '2');
    expect(switched.activeWorkspace).toBe('2');
    expect(getFocusedWindow(switched)?.workspace).toBe('2');

    expect(cycleWorkspace(switched, 1).activeWorkspace).toBe('3');
    expect(cycleWorkspace(switched, -1).activeWorkspace).toBe('1');
  });
});
