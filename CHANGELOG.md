# Changelog

## v2 — Core apps (0.2.0)

- Virtual filesystem in IndexedDB with pure operations, validation, glob expansion, and seeded README, notes, and sample project.
- Rich simulated shell (`devsh`) in lazy-loaded xterm.js: quoting, variable expansion, globs, pipes, `<`/`>`/`>>` redirection, `&&`/`||`/`;`, Tab completion, history, line editing, and ~30 built-in commands.
- Lazy-loaded Monaco editor with autosave, `Ctrl+S`, per-file models, theme mapping, and local Vite workers (no CDN).
- Files, Notes, and Preview apps on the shared FS; Preview renders Markdown safely as React elements and HTML inside a sandboxed iframe.
- Window titles reflect the active file; dock, command palette, and `open`/`edit` shell commands launch all apps.
- Added FS and shell unit tests plus v2 app smoke tests (28 total).

## v1 — Shell (0.1.0)

- Scaffolded Vite + React + TypeScript (strict), Tailwind CSS v4, Vitest, ESLint, Prettier, pnpm.
- Window manager: open, close, focus, move, resize (8 handles), minimize, maximize/restore, snap halves; layout persists per workspace in IndexedDB via `idb` and Zustand persist.
- Desktop shell: top status bar with clock and 4-workspace switcher, bottom dock with running indicators, `Ctrl+K` command palette.
- Settings app: 5 themes (Tokyo Night, Catppuccin, Gruvbox, Nord, Blueprint Light), motion preference, keyboard shortcut reference, layout reset.
- Keyboard shortcuts: `Alt+1..4`, `Alt+←/→`, `Alt+Shift+←/→/↑/↓`, `Alt+Q`, `Ctrl+K`.
- Accessibility: aria labels on window controls, visible focus rings, `prefers-reduced-motion` support.
- Unit tests for window manager operations and app boot/open/close/theme smoke tests.
