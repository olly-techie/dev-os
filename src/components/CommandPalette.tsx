import { useEffect, useRef, useState } from 'react';
import { APP_IDS, getFocusedWindow, WORKSPACES } from '../lib/window-manager';
import { THEMES } from '../lib/themes';
import { useSettingsStore } from '../store/settings';
import { useWindowsStore } from '../store/windows';

interface Command {
  id: string;
  label: string;
  hint?: string;
  run: () => void;
}

interface CommandPaletteProps {
  onClose: () => void;
}

export function CommandPalette({ onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const windowsState = useWindowsStore();
  const setTheme = useSettingsStore((s) => s.setTheme);
  const focused = getFocusedWindow(windowsState);

  const commands: Command[] = (() => {
    const list: Command[] = [
      ...APP_IDS.map((appId) => ({
        id: `open-${appId}`,
        label: `Open ${appId.charAt(0).toUpperCase()}${appId.slice(1)}`,
        hint: 'App',
        run: () => windowsState.openApp(appId),
      })),
      ...WORKSPACES.map((ws) => ({
        id: `ws-${ws}`,
        label: `Switch to workspace ${ws}`,
        hint: `Alt+${ws}`,
        run: () => windowsState.switchWorkspace(ws),
      })),
      ...THEMES.map((theme) => ({
        id: `theme-${theme.id}`,
        label: `Theme: ${theme.name}`,
        hint: 'Theme',
        run: () => setTheme(theme.id),
      })),
    ];

    if (focused) {
      list.push(
        {
          id: 'maximize',
          label: `${focused.maximized ? 'Restore' : 'Maximize'} ${focused.title}`,
          hint: 'Alt+Shift+↑',
          run: () => windowsState.toggleMaximize(focused.id),
        },
        {
          id: 'minimize',
          label: `Minimize ${focused.title}`,
          hint: 'Alt+Shift+↓',
          run: () => windowsState.minimizeWindow(focused.id),
        },
        {
          id: 'snap-left',
          label: `Snap ${focused.title} left`,
          hint: 'Alt+Shift+←',
          run: () => windowsState.snapWindow(focused.id, 'left'),
        },
        {
          id: 'snap-right',
          label: `Snap ${focused.title} right`,
          hint: 'Alt+Shift+→',
          run: () => windowsState.snapWindow(focused.id, 'right'),
        },
        {
          id: 'close',
          label: `Close ${focused.title}`,
          hint: 'Alt+Q',
          run: () => windowsState.closeWindow(focused.id),
        },
      );
    }

    list.push({
      id: 'reset-layout',
      label: 'Reset window layout',
      hint: 'Layout',
      run: () => windowsState.resetLayout(),
    });
    return list;
  })();

  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? commands.filter((command) =>
        `${command.label} ${command.hint ?? ''}`.toLowerCase().includes(needle),
      )
    : commands;

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    setSelected(0);
  }, [query]);

  function execute(command: Command | undefined) {
    if (!command) return;
    command.run();
    onClose();
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelected((index) => Math.min(index + 1, filtered.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelected((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      execute(filtered[selected]);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[10000] flex items-start justify-center bg-black/50 pt-[12vh]"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-[min(560px,calc(100vw-32px))] overflow-hidden rounded-[4px] border border-line-strong bg-panel window-shadow"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2 border-b border-line px-3">
          <span aria-hidden="true" className="font-mono text-accent">
            &gt;
          </span>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Type a command..."
            aria-label="Search commands"
            className="h-11 w-full bg-transparent font-mono text-sm text-ink outline-none placeholder:text-muted/70"
          />
          <kbd className="rounded-[2px] border border-line px-1.5 py-0.5 font-mono text-[10px] text-muted">
            ESC
          </kbd>
        </div>

        <ul role="listbox" aria-label="Commands" className="max-h-[50vh] overflow-auto py-1">
          {filtered.length === 0 ? (
            <li className="px-3 py-6 text-center font-mono text-xs text-muted">
              No matching commands
            </li>
          ) : (
            filtered.map((command, index) => (
              <li key={command.id} role="option" aria-selected={index === selected}>
                <button
                  type="button"
                  className={`flex w-full items-center justify-between px-3 py-2 text-left font-mono text-xs ${
                    index === selected ? 'bg-accent text-accent-ink' : 'text-ink hover:bg-surface'
                  }`}
                  onMouseEnter={() => setSelected(index)}
                  onClick={() => execute(command)}
                >
                  <span>{command.label}</span>
                  {command.hint && (
                    <span className={index === selected ? 'opacity-80' : 'text-muted'}>
                      {command.hint}
                    </span>
                  )}
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
