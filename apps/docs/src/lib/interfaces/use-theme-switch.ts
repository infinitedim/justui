export interface ThemeSwitch {
  /** False until mounted, so the server and first client render agree. */
  isDark: boolean;
  toggle: () => void;
}
