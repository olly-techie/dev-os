# Changelog

## v1 — Shell (0.1.0)

- Scaffolded Vite + React + TypeScript (strict), Tailwind CSS v4, Vitest, ESLint, Prettier, pnpm.
- Window manager: open, close, focus, move, resize (8 handles), minimize, maximize/restore, snap halves; layout persists per workspace in IndexedDB via `idb` and Zustand persist.
- Desktop shell: top status bar with clock and 4-workspace switcher, bottom dock with running indicators, `Ctrl+K` command palette.
- Settings app: 5 themes (Tokyo Night, Catppuccin, Gruvbox, Nord, Blueprint Light), motion preference, keyboard shortcut reference, layout reset.
- Keyboard shortcuts: `Alt+1..4`, `Alt+←/→`, `Alt+Shift+←/→/↑/↓`, `Alt+Q`, `Ctrl+K`.
- Accessibility: aria labels on window controls, visible focus rings, `prefers-reduced-motion` support.
- Unit tests for window manager operations and app boot/open/close/theme smoke tests.
