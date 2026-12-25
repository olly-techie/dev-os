import { SHORTCUTS, type MotionMode } from '../lib/shortcuts';
import { THEMES } from '../lib/themes';
import { useSettingsStore } from '../store/settings';
import { useWindowsStore } from '../store/windows';

const MOTION_OPTIONS: { id: MotionMode; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'reduced', label: 'Reduced' },
  { id: 'full', label: 'Full' },
];

export function SettingsApp() {
  const { theme, motion, setTheme, setMotion } = useSettingsStore();
  const resetLayout = useWindowsStore((s) => s.resetLayout);
  const closeAllWindows = useWindowsStore((s) => s.closeAllWindows);

  return (
    <div className="space-y-6 p-5 text-sm">
      <div>
        <h1 className="font-mono text-base font-semibold tracking-wider text-accent">SETTINGS</h1>
        <p className="mt-1 text-xs text-muted">
          Appearance, motion, and keyboard controls. Everything is saved to IndexedDB.
        </p>
      </div>

      <section aria-labelledby="theme-heading">
        <h2
          id="theme-heading"
          className="mb-2 font-mono text-xs uppercase tracking-widest text-muted"
        >
          Theme
        </h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {THEMES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={theme === item.id}
              className={`flex items-center gap-2 rounded-[3px] border px-2.5 py-2 text-left font-mono text-xs transition-colors ${
                theme === item.id
                  ? 'border-accent bg-surface text-ink'
                  : 'border-line bg-elevated text-muted hover:text-ink'
              }`}
              onClick={() => setTheme(item.id)}
            >
              <span
                aria-hidden="true"
                className="h-4 w-4 shrink-0 rounded-[2px] border border-line"
                style={{
                  background: `linear-gradient(135deg, ${item.accent} 0 50%, ${item.bg} 50% 100%)`,
                }}
              />
              <span className="truncate">{item.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="motion-heading">
        <h2
          id="motion-heading"
          className="mb-2 font-mono text-xs uppercase tracking-widest text-muted"
        >
          Motion
        </h2>
        <div className="inline-flex overflow-hidden rounded-[3px] border border-line">
          {MOTION_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={motion === option.id}
              className={`px-3 py-1.5 font-mono text-xs ${
                motion === option.id
                  ? 'bg-accent text-accent-ink'
                  : 'bg-elevated text-muted hover:text-ink'
              }`}
              onClick={() => setMotion(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      <section aria-labelledby="shortcuts-heading">
        <h2
          id="shortcuts-heading"
          className="mb-2 font-mono text-xs uppercase tracking-widest text-muted"
        >
          Keyboard shortcuts
        </h2>
        <dl className="divide-y divide-line rounded-[3px] border border-line">
          {SHORTCUTS.map((shortcut) => (
            <div key={shortcut.id} className="flex items-center justify-between gap-3 px-3 py-1.5">
              <dt className="text-xs text-ink">{shortcut.label}</dt>
              <dd className="shrink-0 font-mono text-[11px] text-muted">{shortcut.keys}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="layout-heading">
        <h2
          id="layout-heading"
          className="mb-2 font-mono text-xs uppercase tracking-widest text-muted"
        >
          Layout
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-[3px] border border-line bg-elevated px-3 py-1.5 font-mono text-xs text-ink hover:border-line-strong"
            onClick={resetLayout}
          >
            Reset window layout
          </button>
          <button
            type="button"
            className="rounded-[3px] border border-line bg-elevated px-3 py-1.5 font-mono text-xs text-muted hover:border-danger hover:text-danger"
            onClick={closeAllWindows}
          >
            Close all windows
          </button>
        </div>
      </section>

      <footer className="border-t border-line pt-3 font-mono text-[11px] text-muted">
        Dev OS v1 — Shell · v2 core apps, v3 agent panes, v4 optional connections, v5 PWA &amp;
        polish.
      </footer>
    </div>
  );
}
