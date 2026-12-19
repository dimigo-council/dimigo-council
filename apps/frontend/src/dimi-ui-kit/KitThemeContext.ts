import { createContext, useContext } from 'react';
import type { KitMode } from './theme';

export interface KitThemeControls {
  /** The mode in use: the override if there is one, else the OS preference. */
  mode: KitMode;
  /** The explicit override, or null to follow `prefers-color-scheme`. */
  modeOverride: KitMode | null;
  setMode: (mode: KitMode | null) => void;
}

export const KitThemeContext = createContext<KitThemeControls | null>(null);

/** Reads and changes the kit's color mode. Use inside <KitThemeProvider>. */
export function useKitTheme(): KitThemeControls {
  const controls = useContext(KitThemeContext);
  if (!controls)
    throw new Error('useKitTheme must be used inside <KitThemeProvider>');
  return controls;
}
