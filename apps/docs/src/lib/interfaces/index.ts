import type {
  PartGroupId,
  CutPartSlug,
  DartTokenKind,
  JustUIPreset,
  Locale,
} from '@/lib/types';
import type { KeyboardEvent } from 'react';

/**
 * Copy of the components page (`/[lang]/docs/components`). `{count}` and
 * `{name}` are filled with `formatMessage`; counts come from
 * `src/lib/parts.ts`, never from the copy.
 */
export interface ComponentsPageDictionary {
  metaTitle: string;
  metaDescription: string;
  title: string;
  lead: string;
  copyPart: string;
  openDocs: string;
  /** Runner names (landing v3 `ixA`-`ixF`). */
  groups: Record<PartGroupId, string>;
  filter: {
    label: string;
    placeholder: string;
    clear: string;
    reset: string;
    jumpLabel: string;
    count: string;
    emptyTitle: string;
  };
}

export interface CutDeal {
  readonly deal: readonly CutPartSlug[];
  readonly target: CutPartSlug;
}

export interface DartToken {
  readonly text: string;
  readonly kind: DartTokenKind;
}

/** Copy shown inside the runner-kit demo parts (landing and 404). */
export interface KitDictionary {
  saveChanges: string;
  save: string;
  saveDraft: string;
  cancel: string;
  wifi: string;
  remember: string;
  project: string;
  badProject: string;
  sendTo: string;
  badEmail: string;
  volume: string;
  alertVolume: string;
  frequency: string;
  weekly: string;
  monthly: string;
  uploading: string;
  draft: string;
  tabs: readonly [string, string, string];
  saved: string;
  savedBody: string;
  notifSaved: string;
  notifications: string;
  notificationsBody: string;
  productUpdates: string;
  weeklyDigest: string;
  copy: string;
  accordionQuestion: string;
  accordionAnswer: string;
  discardTitle: string;
  discard: string;
  share: string;
  sidebar: readonly [string, string, string];
  bottomNav: readonly [string, string, string];
  part: string;
  folder: string;
  month: string;
  slide: string;
  slideAria: string;
  files: string;
  editor: string;
  settings: string;
  add: string;
  bold: string;
  breadcrumb: string;
  sidebarLabel: string;
  bottomNavLabel: string;
  tabsLabel: string;
  daysLabel: string;
  slidesLabel: string;
  /** Weekday abbreviations from Monday (live date pickers). */
  weekdays: readonly [string, string, string, string, string, string, string];
  /** Screen reader name of a day cell: `{day}`, `{month}`, `{year}`. */
  dayLabel: string;
  /** Screen reader name of a resizable splitter: `{index}`. */
  splitterLabel: string;
  /** Screen reader name of the scroll area demo. */
  scrollAreaLabel: string;
  /** Screen reader name of the time picker demo. */
  timePickerLabel: string;
  /** Label for the hour segment in the time picker. */
  hourLabel: string;
  /** Label for the minute segment in the time picker. */
  minuteLabel: string;
  /** Label for the period segment in the time picker. */
  periodLabel: string;
  /** AM period label in the time picker. */
  amLabel: string;
  /** PM period label in the time picker. */
  pmLabel: string;
  /** Tooltip for switching the time picker to dial mode. */
  dialModeTooltip: string;
  /** Tooltip for switching the time picker to input mode. */
  inputModeTooltip: string;
  /** Tooltip for switching the time picker to spinner mode. */
  spinnerModeTooltip: string;
  /** Semantic label for increasing a time picker value. */
  nextValueLabel: string;
  /** Semantic label for decreasing a time picker value. */
  previousValueLabel: string;
}

/**
 * Landing copy. `{name}` placeholders are filled with `formatMessage`;
 * counts always come from `src/lib/parts.ts`, never from the copy.
 */
export interface LandingDictionary {
  metaTitle: string;
  heroTitle: string;
  heroDescription: string;
  runners: string;
  presetNotes: Record<JustUIPreset, string>;
  partsCount: string;
  landsAs: string;
  cutTitle: string;
  cutLead: string;
  cutPart: string;
  cutInspect: string;
  cutViewA: string;
  cutDeal: string;
  cutCodeEmpty: string;
  runnersTitle: string;
  runnersLead: string;
  runnersTraceHint: string;
  runnersTail: string;
  partsUsed: string;
  removeDevice: string;
  deviceRemoved: string;
  digestOffTitle: string;
  digestOffBody: string;
  installTitle: string;
  installLead: string;
  stepInstall: string;
  stepInstallBody: string;
  stepInstallAdds: string;
  stepInstallPath: string;
  stepInit: string;
  stepInitBody: string;
  stepInitWrites: string;
  stepAdd: string;
  stepAddBody: string;
  stepAddLands: string;
  moreFiles: string;
  installBridge: string;
  featuresTitle: string;
  featuresLead: string;
  checksumVerified: string;
  sourceTitle: string;
  sourceBody: string;
  dryRunNote: string;
  diffNote: string;
  textTitle: string;
  textBody: string;
  surfaceColumn: string;
  textColumn: string;
  onPaper: string;
  onInk: string;
  landingPartsLead: string;
}

/** 404 copy. `{name}` placeholders are filled with `formatMessage`. */
export interface NotFoundDictionary {
  metaTitle: string;
  description: string;
  title: string;
  /** Stands in for the path before the page knows it (prerender). */
  thisPage: string;
  pathTail: string;
  missing: string;
  runnerNote: string;
  nearestNote: string;
  lookup: string;
  lookupPlaceholder: string;
  home: string;
  docs: string;
  lookupExact: string;
  lookupNear: string;
  lookupNone: string;
}

export interface PlaygroundDictionary {
  preview: string;
  preset: string;
  reset: string;
  backToPreview: string;
  viewCode: string;
  hideCode: string;
  copy: string;
  copied: string;
  copyFailed: string;
  appearance: string;
  content: string;
  behavior: string;
  advanced: string;
  variant: string;
  size: string;
  label: string;
  loading: string;
  disabled: string;
  fullWidth: string;
  leading: string;
  trailing: string;
  textHint: string;
  placeholder: string;
  initialValue: string;
  validation: string;
  clear: string;
  readOnly: string;
  title: string;
  position: string;
  barrierDismiss: string;
  tooltip: string;
  description: string;
  direction: string;
  checked: string;
  indeterminate: string;
  selected: string;
  value: string;
  showLabels: string;
  showArrows: string;
  showDots: string;
  autoPlay: string;
  loop: string;
  multiple: string;
  collapsible: string;
  collapsed: string;
  searchable: string;
  count: string;
  maxVisible: string;
  initials: string;
  status: string;
  shape: string;
  dot: string;
  dismissible: string;
  side: string;
  placement: string;
  action: string;
  sortable: string;
  selectable: string;
  stickyHeader: string;
  striped: string;
  bordered: string;
  header: string;
  footer: string;
  mode: string;
  showPresets: string;
  animated: string;
  showScrollbars: string;
  fadeEdges: string;
  ratio: string;
  trigger: string;
  text: string;
  helperText: string;
  error: string;
  icon: string;
  showContent: string;
  thickness: string;
  showLabel: string;
  restore: string;
  pause: string;
  play: string;
  dismiss: string;
  selectAll: string;
  modeSwitch: string;
  firstDay: string;
  transition: string;
  selectFrequencyError: string;
}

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

/** State and action of a copy-to-clipboard control. */
export interface CopyText {
  /** True for 1.6s after a successful copy. */
  copied: boolean;
  /** Writes [text] to the clipboard. */
  copy: () => Promise<void>;
}

export interface UseRovingTabsReturn<T extends string> {
  registerTab: (id: T) => (node: HTMLButtonElement | null) => void;
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void;
}

export interface ThemeSwitch {
  /** False until mounted, so the server and first client render agree. */
  isDark: boolean;
  toggle: () => void;
}
