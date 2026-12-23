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
