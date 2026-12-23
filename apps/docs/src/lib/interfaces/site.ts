/** Navigation item for the Docs column in the site footer. */
export interface DocsFooterItem {
  key: 'gettingStarted' | 'cliReference' | 'presets' | 'theming';
  path: '' | `/${string}`;
}

/** Navigation item for the Project column in the site footer. */
export interface ProjectFooterItem {
  key: 'github' | 'changelog' | 'issues' | 'license';
  href: string;
}
