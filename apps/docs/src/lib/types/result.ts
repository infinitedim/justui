/**
 * Outcome of an operation that can fail for expected reasons (bad input,
 * missing data, a failed load). Throw only for bugs (`docs-web.md`).
 */
export type Result<T, E = string> =
  { ok: true; value: T } | { ok: false; error: E };
