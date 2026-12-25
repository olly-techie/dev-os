import { useEffect, useState } from 'react';
import { WORKSPACES, type WorkspaceId } from '../lib/window-manager';

interface StatusBarProps {
  activeWorkspace: WorkspaceId;
  focusedTitle?: string;
  workspaceCounts: Record<WorkspaceId, number>;
  onSwitchWorkspace: (workspace: WorkspaceId) => void;
  onOpenPalette: () => void;
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function StatusBar({
  activeWorkspace,
  focusedTitle,
  workspaceCounts,
  onSwitchWorkspace,
  onOpenPalette,
}: StatusBarProps) {
  const [clock, setClock] = useState(() => formatClock(new Date()));

  useEffect(() => {
    const timer = window.setInterval(() => setClock(formatClock(new Date())), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <header className="flex h-8 shrink-0 items-center gap-3 border-b border-line bg-base px-3 font-mono text-xs">
      <span className="font-semibold tracking-[0.18em] text-accent">DEV OS</span>
      <span aria-hidden="true" className="h-4 w-px bg-line" />

      <div role="tablist" aria-label="Workspaces" className="flex items-center gap-1">
        {WORKSPACES.map((ws) => (
          <button
            key={ws}
            type="button"
            role="tab"
            aria-selected={activeWorkspace === ws}
            aria-label={`Workspace ${ws}${workspaceCounts[ws] ? `, ${workspaceCounts[ws]} windows` : ''}`}
            title={`Workspace ${ws} (Alt+${ws})`}
            className={`flex h-5 min-w-6 items-center justify-center rounded-[2px] border px-1.5 text-[11px] ${
              activeWorkspace === ws
                ? 'border-accent bg-accent text-accent-ink font-semibold'
                : 'border-line text-muted hover:text-ink'
            }`}
            onClick={() => onSwitchWorkspace(ws)}
          >
            {ws}
          </button>
        ))}
      </div>

      <span aria-hidden="true" className="h-4 w-px bg-line" />
      <span className="min-w-0 truncate text-muted" title={focusedTitle ?? ''}>
        {focusedTitle ?? 'Desktop'}
      </span>

      <div className="ml-auto flex items-center gap-3 text-muted">
        <button
          type="button"
          className="hidden sm:inline hover:text-ink"
          onClick={onOpenPalette}
          title="Open command palette"
        >
          Ctrl+K
        </button>
        <span title="Agent panes arrive in v3">agents: 0</span>
        <span aria-label={`Current time ${clock}`} className="text-ink">
          {clock}
        </span>
      </div>
    </header>
  );
}
