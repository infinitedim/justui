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
