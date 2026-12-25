export type MotionMode = 'system' | 'reduced' | 'full';

export interface Shortcut {
  id: string;
  label: string;
  keys: string;
  matches: (event: KeyboardEvent) => boolean;
}

const isMod = (event: KeyboardEvent) => event.ctrlKey || event.metaKey;

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === 'INPUT' ||
    target.tagName === 'TEXTAREA' ||
    target.tagName === 'SELECT'
  );
}

export const SHORTCUTS: Shortcut[] = [
  {
    id: 'palette',
    label: 'Open command palette',
    keys: 'Ctrl + K',
    matches: (e) => isMod(e) && !e.altKey && e.key.toLowerCase() === 'k',
  },
  {
    id: 'ws-1',
    label: 'Switch to workspace 1',
    keys: 'Alt + 1',
    matches: (e) => e.altKey && !isMod(e) && e.key === '1',
  },
  {
    id: 'ws-2',
    label: 'Switch to workspace 2',
    keys: 'Alt + 2',
    matches: (e) => e.altKey && !isMod(e) && e.key === '2',
  },
  {
    id: 'ws-3',
    label: 'Switch to workspace 3',
    keys: 'Alt + 3',
    matches: (e) => e.altKey && !isMod(e) && e.key === '3',
  },
  {
    id: 'ws-4',
    label: 'Switch to workspace 4',
    keys: 'Alt + 4',
    matches: (e) => e.altKey && !isMod(e) && e.key === '4',
  },
  {
    id: 'ws-prev',
    label: 'Previous workspace',
    keys: 'Alt + ←',
    matches: (e) => e.altKey && !e.shiftKey && !isMod(e) && e.key === 'ArrowLeft',
  },
  {
    id: 'ws-next',
    label: 'Next workspace',
    keys: 'Alt + →',
    matches: (e) => e.altKey && !e.shiftKey && !isMod(e) && e.key === 'ArrowRight',
  },
  {
    id: 'snap-left',
    label: 'Snap focused window left',
    keys: 'Alt + Shift + ←',
    matches: (e) => e.altKey && e.shiftKey && !isMod(e) && e.key === 'ArrowLeft',
  },
  {
    id: 'snap-right',
    label: 'Snap focused window right',
    keys: 'Alt + Shift + →',
    matches: (e) => e.altKey && e.shiftKey && !isMod(e) && e.key === 'ArrowRight',
  },
  {
    id: 'maximize',
    label: 'Maximize / restore focused window',
    keys: 'Alt + Shift + ↑',
    matches: (e) => e.altKey && e.shiftKey && !isMod(e) && e.key === 'ArrowUp',
  },
  {
    id: 'minimize',
    label: 'Minimize focused window',
    keys: 'Alt + Shift + ↓',
    matches: (e) => e.altKey && e.shiftKey && !isMod(e) && e.key === 'ArrowDown',
  },
  {
    id: 'close',
    label: 'Close focused window',
    keys: 'Alt + Q',
    matches: (e) => e.altKey && !e.shiftKey && !isMod(e) && e.key.toLowerCase() === 'q',
  },
];

export function findShortcut(event: KeyboardEvent, allowWhileTyping = false): Shortcut | undefined {
  if (!allowWhileTyping && isTypingTarget(event.target)) return undefined;
  return SHORTCUTS.find((shortcut) => shortcut.matches(event));
}
