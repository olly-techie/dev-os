import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';
import { type FsState } from '../lib/fs';
import { completeInput, executeCommandLine } from '../lib/shell';
import { THEME_COLORS } from '../lib/theme-colors';
import { type ThemeId } from '../lib/themes';
import { useFsStore } from '../store/fs';
import { useSettingsStore } from '../store/settings';
import { useWindowsStore } from '../store/windows';

function xtermTheme(id: ThemeId) {
  const colors = THEME_COLORS[id];
  return {
    background: colors.panel,
    foreground: colors.fg,
    cursor: colors.accent,
    selectionBackground: `${colors.accent}44`,
    black: colors.bg,
    blue: '#7aa2f7',
    cyan: '#7dcfff',
    green: '#9ece6a',
    red: '#f7768e',
    yellow: '#e0af68',
  };
}

export function TerminalApp() {
  const hostRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const theme = useSettingsStore((s) => s.theme);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const term = new Terminal({
      fontFamily: "'JetBrains Mono', 'IBM Plex Mono', ui-monospace, monospace",
      fontSize: 13,
      cursorBlink: true,
      convertEol: true,
      theme: xtermTheme(useSettingsStore.getState().theme),
      scrollback: 2000,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host);
    fit.fit();
    termRef.current = term;

    let cwd = '/';
    let env: Record<string, string> = {};
    const history: string[] = [];
    let historyIndex = history.length;
    let input = '';
    let cursor = 0;

    const prompt = () => `\x1b[36mdev@devos\x1b[0m:\x1b[34m${cwd === '/' ? '~' : cwd}\x1b[0m$ `;

    const writePrompt = () => {
      term.write(prompt());
      historyIndex = history.length;
      input = '';
      cursor = 0;
    };

    const redraw = () => {
      term.write(`\r\x1b[2K${prompt()}${input}`);
      const right = input.length - cursor;
      if (right > 0) term.write(`\x1b[${right}D`);
    };

    const shellContext = () => ({
      fs: useFsStore.getState() as FsState,
      cwd,
      env,
      history,
      openApp: (
        appId: 'settings' | 'terminal' | 'editor' | 'files' | 'notes' | 'preview',
        options?: { fileId?: string },
      ) => {
        useWindowsStore.getState().openApp(appId, options);
      },
      setTheme: (id: ThemeId) => useSettingsStore.getState().setTheme(id),
    });

    const submit = () => {
      term.write('\r\n');
      const line = input;
      if (line.trim()) {
        history.push(line);
        const result = executeCommandLine(line, shellContext());
        if (result.clear) {
          term.write('\x1b[2J\x1b[H');
        } else if (result.output) {
          term.write(result.output);
        }
        cwd = result.cwd;
        env = result.env;
      }
      writePrompt();
    };

    const disposable = term.onData((data) => {
      if (data === '\r') {
        submit();
        return;
      }
      if (data === '\u007f' || data === '\b') {
        if (cursor > 0) {
          input = input.slice(0, cursor - 1) + input.slice(cursor);
          cursor -= 1;
          redraw();
        }
        return;
      }
      if (data === '\x1b[A') {
        if (historyIndex > 0) {
          historyIndex -= 1;
          input = history[historyIndex];
          cursor = input.length;
          redraw();
        }
        return;
      }
      if (data === '\x1b[B') {
        if (historyIndex < history.length - 1) {
          historyIndex += 1;
          input = history[historyIndex];
        } else {
          historyIndex = history.length;
          input = '';
        }
        cursor = input.length;
        redraw();
        return;
      }
      if (data === '\x1b[C') {
        if (cursor < input.length) {
          cursor += 1;
          redraw();
        }
        return;
      }
      if (data === '\x1b[D') {
        if (cursor > 0) {
          cursor -= 1;
          redraw();
        }
        return;
      }
      if (data === '\t') {
        const completed = completeInput(input, shellContext());
        if (completed.value !== input) {
          input = completed.value;
          cursor = input.length;
          redraw();
        } else if (completed.candidates.length > 1) {
          term.write(`\r\n\x1b[2m${completed.candidates.join('  ')}\x1b[0m`);
          redraw();
        }
        return;
      }
      if (data === '\x03') {
        term.write('^C\r\n');
        writePrompt();
        return;
      }
      if (data === '\x0c') {
        term.write('\x1b[2J\x1b[H');
        redraw();
        return;
      }
      if (data === '\x15') {
        input = '';
        cursor = 0;
        redraw();
        return;
      }
      if (data === '\x01') {
        cursor = 0;
        redraw();
        return;
      }
      if (data === '\x05') {
        cursor = input.length;
        redraw();
        return;
      }
      if (data >= ' ' && !data.startsWith('\x1b')) {
        input = input.slice(0, cursor) + data + input.slice(cursor);
        cursor += data.length;
        redraw();
      }
    });

    term.writeln('\x1b[36mdevsh\x1b[0m — Dev OS shell. Type \x1b[33mhelp\x1b[0m for commands.');
    writePrompt();

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            try {
              fit.fit();
            } catch {
              // Container can be temporarily hidden during workspace switches.
            }
          })
        : undefined;
    observer?.observe(host);

    return () => {
      observer?.disconnect();
      disposable.dispose();
      term.dispose();
      termRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (termRef.current) termRef.current.options.theme = xtermTheme(theme);
  }, [theme]);

  return (
    <div
      ref={hostRef}
      className="h-full w-full overflow-hidden bg-panel p-2"
      aria-label="Terminal"
    />
  );
}
