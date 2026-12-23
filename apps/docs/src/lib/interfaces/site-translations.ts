import type { Locale } from '@/lib/types/i18n';

/** Chrome strings shared by the landing and the 404. */
export interface SiteDictionary {
  homeLabel: string;
  mainNavigation: string;
  docs: string;
  components: string;
  allComponents: string;
  search: string;
  menu: string;
  closeMenu: string;
  toDark: string;
  toLight: string;
  language: string;
  github: string;
  os: string;
  copy: string;
  copied: string;
  copyInstall: string;
  copyCommand: string;
  presetLabel: string;
  footerLabel: string;
  localeNames: Record<Locale, string>;
  languageAria: string;
  footerPitch: string;
  footerDocs: Record<
    'gettingStarted' | 'cliReference' | 'presets' | 'theming',
    string
  >;
  footerProjectHeading: string;
  footerProject: Record<'github' | 'changelog' | 'issues' | 'license', string>;
}
