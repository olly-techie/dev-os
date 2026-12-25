# Agent brief — scaffold Dev OS, prod-ready, v1 to v5

You are building Dev OS, a web-based developer desktop. Read every doc in this folder before writing code. Build in roadmap order. Do not invent copy, metrics, or claims. Do not add paid services, BYOK requirements, or hardware dependencies. Free tiers only.

## Already done (do not redo)
- Product concept, scope, and version plan are decided in these docs.
- No code exists yet. Scaffold from zero.

## Stack
- Vite + React + TypeScript, Tailwind CSS.
- xterm.js for terminal, Monaco for editor.
- Zustand for state, IndexedDB (via idb) for persistence.
- Deploy target: Vercel or Netlify free tier. No backend required until v4.

## Rules
- Keyboard-first, Omarchy-inspired, dark theme default.
- Every window draggable, resizable, focusable, closable, minimizable.
- All state persists across reload: layout, files, settings, theme.
- No placeholder lorem ipsum in shipped UI; use real functional defaults.
- Accessibility: focus rings, aria labels on window controls, reduced-motion respect.
- Performance: lazy-load Monaco and xterm; initial bundle lean.

## Deliverable per version
Working app meeting that version's acceptance criteria in docs/04-roadmap-v1-v5.md, with README updated: run commands, architecture notes, screenshots placeholder, roadmap status.
