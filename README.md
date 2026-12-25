# Dev OS

A keyboard-first browser desktop for developers. Open a URL, get a workspace with draggable windows, themes, and a command palette — everything persists across reloads.

Side project by Abdul (Aqinode). Built as a playground for what Agent OS could be.

## Quick start

```bash
pnpm install
pnpm dev
```

Checks: `pnpm typecheck` · `pnpm lint` · `pnpm test` · `pnpm build`

## What's working (v1 — Shell)

- Four workspaces, each with its own window layout
- Draggable, resizable, minimizable, maximizable, snappable windows
- `Ctrl+K` command palette for apps, workspaces, themes, and window actions
- Five themes: Tokyo Night, Catppuccin, Gruvbox, Nord, Blueprint Light
- Settings app with theme/motion controls and shortcut reference
- Layout, theme, and settings saved to IndexedDB

| Keys              | Action                   |
| ----------------- | ------------------------ |
| `Ctrl+K`          | Command palette          |
| `Alt+1..4`        | Switch workspace         |
| `Alt+← / →`       | Cycle workspaces         |
| `Alt+Shift+← / →` | Snap window left / right |
| `Alt+Shift+↑ / ↓` | Maximize / minimize      |
| `Alt+Q`           | Close window             |

## Roadmap

- **v1 — Shell** ✅
- **v2 — Core apps:** simulated terminal, Monaco editor, virtual filesystem, notes, preview
- **v3 — Agent panes:** working / blocked / idle / done states, mock agents, escalation toasts
- **v4 — Real connections:** optional, free tiers only, feature-flagged
- **v5 — Polish:** PWA, workspace export/import, onboarding, low-end performance pass

The full product brief and specs live in [`docs/`](docs/00-agent-brief.md).
