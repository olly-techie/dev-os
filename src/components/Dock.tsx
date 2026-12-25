import { APP_IDS, type AppId } from '../lib/window-manager';

interface DockProps {
  runningApps: AppId[];
  onLaunch: (appId: AppId) => void;
  onOpenPalette: () => void;
}

const APP_LABELS: Record<AppId, string> = {
  settings: 'Settings',
  terminal: 'Terminal',
  editor: 'Editor',
  files: 'Files',
  notes: 'Notes',
  preview: 'Preview',
};

const APP_GLYPHS: Record<AppId, string> = {
  settings: '⚙',
  terminal: '>_',
  editor: '✎',
  files: '▤',
  notes: '▧',
  preview: '◫',
};

export function Dock({ runningApps, onLaunch, onOpenPalette }: DockProps) {
  return (
    <nav
      aria-label="Dock"
      className="flex h-14 shrink-0 items-center justify-center gap-2 border-t border-line bg-base/95 px-3"
    >
      {APP_IDS.map((appId) => {
        const running = runningApps.includes(appId);
        return (
          <button
            key={appId}
            type="button"
            aria-label={`Open ${APP_LABELS[appId]}${running ? ' (running)' : ''}`}
            aria-pressed={running}
            title={APP_LABELS[appId]}
            className={`relative flex h-10 w-10 items-center justify-center rounded-[3px] border text-lg transition-colors ${
              running
                ? 'border-line-strong bg-elevated text-ink'
                : 'border-line bg-panel text-muted hover:text-ink'
            }`}
            onClick={() => onLaunch(appId)}
          >
            <span aria-hidden="true">{APP_GLYPHS[appId]}</span>
            {running && (
              <span
                aria-hidden="true"
                className="absolute -bottom-1 h-1 w-5 rounded-full bg-accent"
              />
            )}
          </button>
        );
      })}

      <span aria-hidden="true" className="mx-1 h-7 w-px bg-line" />

      <button
        type="button"
        aria-label="Open command palette (Ctrl+K)"
        title="Command palette (Ctrl+K)"
        className="flex h-10 items-center gap-2 rounded-[3px] border border-line bg-panel px-3 font-mono text-xs text-muted hover:border-line-strong hover:text-ink"
        onClick={onOpenPalette}
      >
        <span aria-hidden="true">⌘</span>
        <span>Launcher</span>
        <kbd className="rounded-[2px] border border-line px-1 text-[10px]">Ctrl+K</kbd>
      </button>
    </nav>
  );
}
