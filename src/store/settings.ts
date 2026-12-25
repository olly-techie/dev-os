import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { idbStorage } from '../lib/persistence';
import type { MotionMode } from '../lib/shortcuts';
import { type ThemeId, isThemeId } from '../lib/themes';

interface SettingsState {
  theme: ThemeId;
  motion: MotionMode;
  setTheme: (theme: ThemeId) => void;
  setMotion: (motion: MotionMode) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'tokyo-night',
      motion: 'system',
      setTheme: (theme) => set({ theme }),
      setMotion: (motion) => set({ motion }),
    }),
    {
      name: 'dev-os-settings',
      storage: createJSONStorage(() => idbStorage),
      merge: (persisted, current) => {
        const saved = persisted as Partial<SettingsState> | undefined;
        return {
          ...current,
          theme: saved?.theme && isThemeId(saved.theme) ? saved.theme : current.theme,
          motion:
            saved?.motion === 'system' || saved?.motion === 'reduced' || saved?.motion === 'full'
              ? saved.motion
              : current.motion,
        };
      },
    },
  ),
);
