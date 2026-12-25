# Dev OS

A keyboard-first browser desktop for developers. Open a URL, get a workspace with draggable windows, a real-feeling shell, an autosaving editor, and a virtual filesystem — everything persists across reloads.

Side project by Abdul (Aqinode). Built as a playground for what Agent OS could be.

## Quick start

```bash
pnpm install
pnpm dev
```

Checks: `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm build`

## What's working (v2 — Core apps)

- Four workspaces, draggable/resizable/minimizable/maximizable/snappable windows
- `Ctrl+K` command palette and five themes (Tokyo Night, Catppuccin, Gruvbox, Nord, Blueprint Light)
- **Terminal** — rich simulated shell (`devsh`) over the virtual FS: quotes, `$VARS`, `*`/`?` globs, pipes, `>`/`>>` redirection, `&&`/`||`/`;`, Tab completion, history, and ~30 commands
- **Editor** — lazy-loaded Monaco with syntax highlighting, autosave, `Ctrl+S`, and theme matching
- **Files** — browse, create, rename, copy/move via shell, delete, open in editor or preview
- **Notes** — autosaving notes in `/notes`
- **Preview** — safe Markdown rendering and sandboxed HTML preview
- All layout, files, and settings persisted in IndexedDB

| Keys              | Action                   |
| ----------------- | ------------------------ |
| `Ctrl+K`          | Command palette          |
| `Alt+1..4`        | Switch workspace         |
| `Alt+← / →`       | Cycle workspaces         |
| `Alt+Shift+← / →` | Snap window left / right |
| `Alt+Shift+↑ / ↓` | Maximize / minimize      |
| `Alt+Q`           | Close window             |

Try in the terminal: `help`, `tree`, `ls -l`, `cat README.md`, `grep -n export sample-project/src/main.ts`, `echo hi > notes/greeting.txt`, `open editor notes/today.md`, `theme nord`.

## Roadmap

- **v1 — Shell** ✅
- **v2 — Core apps** ✅
- **v3 — Agent panes:** working / blocked / idle / done states, mock agents, escalation toasts
- **v4 — Real connections:** optional, free tiers only, feature-flagged
- **v5 — Polish:** PWA, workspace export/import, onboarding, low-end performance pass

The full product brief and specs live in [`docs/`](docs/00-agent-brief.md).
