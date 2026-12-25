import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { APP_IDS } from './lib/window-manager';
import { useFsStore } from './store/fs';
import { useSettingsStore } from './store/settings';
import { APP_TITLES, useWindowsStore } from './store/windows';

// Monaco and xterm require browser APIs absent from jsdom; the shell wiring is
// exercised here while their own behaviour is covered by the shell/FS unit tests.
vi.mock('./apps/EditorApp', () => ({ EditorApp: () => <div>Editor view</div> }));
vi.mock('./apps/TerminalApp', () => ({ TerminalApp: () => <div>Terminal view</div> }));

describe('Dev OS v2 shell smoke test', () => {
  beforeEach(() => {
    useWindowsStore.getState().resetLayout();
    useSettingsStore.setState({ theme: 'tokyo-night', motion: 'system' });
    useFsStore.getState().resetFs();
  });

  it('boots into a desktop with the Settings window open', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
    });
    expect(screen.getByRole('navigation', { name: 'Dock' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'Workspaces' })).toBeInTheDocument();
  });

  it('opens every app through the dock and closes it via window controls', async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument(),
    );

    for (const appId of APP_IDS) {
      expect(
        screen.getByRole('button', { name: new RegExp(`Open ${appId}`, 'i') }),
      ).toBeInTheDocument();
    }

    await user.click(screen.getByRole('button', { name: 'Close Settings' }));
    expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();

    for (const appId of APP_IDS) {
      await user.click(screen.getByRole('button', { name: new RegExp(`Open ${appId}`, 'i') }));
      await waitFor(() => {
        expect(
          screen.getByRole('dialog', { name: new RegExp(APP_TITLES[appId], 'i') }),
        ).toBeInTheDocument();
      });
      await user.click(
        screen.getAllByRole('button', { name: new RegExp(`Close .*${APP_TITLES[appId]}`, 'i') })[0],
      );
    }
  }, 15_000);

  it('supports keyboard shortcuts for workspaces and the command palette', async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument(),
    );

    fireEvent.keyDown(window, { key: '2', altKey: true });
    expect(useWindowsStore.getState().activeWorkspace).toBe('2');
    expect(screen.queryByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();

    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('dialog', { name: 'Command palette' })).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: 'Search commands' }), 'Theme: Nord');
    await user.keyboard('{Enter}');
    expect(useSettingsStore.getState().theme).toBe('nord');
    expect(document.documentElement.dataset.theme).toBe('nord');
  });

  it('switches themes from the Settings app', async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument(),
    );

    await user.click(screen.getByRole('button', { name: 'Gruvbox' }));
    expect(useSettingsStore.getState().theme).toBe('gruvbox');
    expect(document.documentElement.dataset.theme).toBe('gruvbox');
  });

  it('creates a file from the Files app on the shared virtual filesystem', async () => {
    const user = userEvent.setup();
    render(<App />);
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument(),
    );

    await user.click(screen.getByRole('button', { name: /Open Files/i }));
    await user.click(screen.getByRole('button', { name: '+ File' }));
    await user.type(screen.getByLabelText('Name'), 'scratch.md');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    const nodes = Object.values(useFsStore.getState().nodes);
    expect(nodes.some((node) => node.name === 'scratch.md' && node.type === 'file')).toBe(true);
  });
});
