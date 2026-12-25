import { useEffect } from 'react';
import { Desktop } from './shell/Desktop';
import { THEMES } from './lib/themes';
import { useSettingsStore } from './store/settings';
import { useWindowsStore } from './store/windows';

export function App() {
  const theme = useSettingsStore((s) => s.theme);
  const motion = useSettingsStore((s) => s.motion);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    const selected = THEMES.find((item) => item.id === theme);
    root.style.colorScheme = selected?.mode ?? 'dark';
    root.dataset.motion = motion === 'system' ? 'system' : motion;
  }, [theme, motion]);

  useEffect(() => {
    const seedIfEmpty = () => {
      if (useWindowsStore.getState().windows.length === 0) {
        useWindowsStore.getState().openApp('settings');
      }
    };
    const unsubscribe = useWindowsStore.persist.onFinishHydration(seedIfEmpty);
    if (useWindowsStore.persist.hasHydrated()) seedIfEmpty();
    return unsubscribe;
  }, []);

  return <Desktop />;
}

export default App;
