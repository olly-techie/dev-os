export const THEMES = [
  { id: 'tokyo-night', name: 'Tokyo Night', mode: 'dark', bg: '#1a1b26', accent: '#7aa2f7' },
  { id: 'catppuccin', name: 'Catppuccin', mode: 'dark', bg: '#1e1e2e', accent: '#cba6f7' },
  { id: 'gruvbox', name: 'Gruvbox', mode: 'dark', bg: '#282828', accent: '#fabd2f' },
  { id: 'nord', name: 'Nord', mode: 'dark', bg: '#2e3440', accent: '#88c0d0' },
  { id: 'blueprint', name: 'Blueprint Light', mode: 'light', bg: '#e8eef5', accent: '#c93838' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export function isThemeId(value: string): value is ThemeId {
  return THEMES.some((theme) => theme.id === value);
}

export function getThemeName(id: ThemeId): string {
  return THEMES.find((theme) => theme.id === id)?.name ?? id;
}
