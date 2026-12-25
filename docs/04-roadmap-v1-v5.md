# Roadmap v1 to v5

## v1 — Shell
Desktop, dock, workspaces, window manager, command palette, settings, themes.
Acceptance: open/move/resize/close windows, switch workspaces, layout persists on reload, keyboard shortcuts work.

## v2 — Core apps
Terminal (simulated shell), Monaco editor, file manager on virtual FS, notes, preview pane.
Acceptance: create/edit/save files, editor reflects FS, terminal commands operate on FS, all persisted.

## v3 — Agent panes
Agent pane app with Herdr-style states working/blocked/idle/done, mock agents, state sidebar, escalation toast when blocked.
Acceptance: spawn mock agents, states transition, blocked agent surfaces in status bar and palette.

## v4 — Real connections (optional, free only)
Optional backend for real terminal via websocket, connect free-lane agents where terms allow, GitHub repo import (public only).
Acceptance: feature-flagged, app still fully works without backend.

## v5 — Polish and share
PWA install, export/import workspace, shareable demo link, onboarding tour, performance pass on low-end devices, Agent OS lessons doc.
Acceptance: installs as PWA, workspace round-trips, Lighthouse performance acceptable on throttled CPU.
