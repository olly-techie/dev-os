# Architecture

## Structure
- src/shell: desktop, dock, taskbar, workspaces, window manager.
- src/apps: terminal, editor, files, preview, notes, settings, agent-pane.
- src/store: Zustand stores (windows, fs, settings, agents).
- src/lib: persistence (IndexedDB), shortcuts, theme engine.
- src/components: shared UI primitives.

## Window manager
Window state: id, appId, title, x, y, w, h, z, workspace, minimized, maximized, focused.
Operations: open, close, focus, move, resize, minimize, maximize, snap halves, switch workspace.
Persist window layout per workspace.

## Virtual filesystem
Tree of nodes {id, name, type file|folder, content?, parentId, updatedAt} in IndexedDB.
Seed with README, sample project, notes. Editor and files app share the same FS.

## Terminal
xterm.js with a simulated shell: help, ls, cd, cat, echo, clear, open <app>, theme <name>, agents.
Real backend terminal is v4, optional, behind a flag.

## State and persistence
Zustand + persist middleware to IndexedDB. Export/import workspace JSON from settings.
