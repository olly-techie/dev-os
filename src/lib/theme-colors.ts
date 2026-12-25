import type { ThemeId } from './themes';

export interface EditorThemeColors {
  base: 'vs-dark' | 'vs';
  bg: string;
  panel: string;
  fg: string;
  accent: string;
  border: string;
}

export const THEME_COLORS: Record<ThemeId, EditorThemeColors> = {
  'tokyo-night': {
    base: 'vs-dark',
    bg: '#1a1b26',
    panel: '#1f2335',
    fg: '#c0caf5',
    accent: '#7aa2f7',
    border: '#414868',
  },
  catppuccin: {
    base: 'vs-dark',
    bg: '#1e1e2e',
    panel: '#252537',
    fg: '#cdd6f4',
    accent: '#cba6f7',
    border: '#45475a',
  },
  gruvbox: {
    base: 'vs-dark',
    bg: '#282828',
    panel: '#32302f',
    fg: '#ebdbb2',
    accent: '#fabd2f',
    border: '#504945',
  },
  nord: {
    base: 'vs-dark',
    bg: '#2e3440',
    panel: '#353c49',
    fg: '#eceff4',
    accent: '#88c0d0',
    border: '#4c566a',
  },
  blueprint: {
    base: 'vs',
    bg: '#e8eef5',
    panel: '#f4f7fb',
    fg: '#1c2b3a',
    accent: '#c93838',
    border: '#b6c6d8',
  },
};
