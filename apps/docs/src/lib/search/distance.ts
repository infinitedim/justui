import {
  MAX_HIGHLIGHT_SPANS,
  type SearchHighlightSpan,
} from '@/lib/search/types';

/** Maximum code-point length supported by the reusable Lowrance-Wagner buffer. */
const MAX_DL_LEN = 48;
const MATRIX_STRIDE = MAX_DL_LEN + 2;
const dlBuffer = new Uint16Array(MATRIX_STRIDE * MATRIX_STRIDE);

interface KeyCoord {
  readonly row: number;
  readonly col: number;
}

const QWERTY_COORDS: Readonly<Record<string, KeyCoord>> = {
  '1': { row: 0, col: 0 },
  '2': { row: 0, col: 1 },
  '3': { row: 0, col: 2 },
  '4': { row: 0, col: 3 },
  '5': { row: 0, col: 4 },
  '6': { row: 0, col: 5 },
  '7': { row: 0, col: 6 },
  '8': { row: 0, col: 7 },
  '9': { row: 0, col: 8 },
  '0': { row: 0, col: 9 },
  q: { row: 1, col: 0.3 },
  w: { row: 1, col: 1.3 },
  e: { row: 1, col: 2.3 },
  r: { row: 1, col: 3.3 },
  t: { row: 1, col: 4.3 },
  y: { row: 1, col: 5.3 },
  u: { row: 1, col: 6.3 },
  i: { row: 1, col: 7.3 },
  o: { row: 1, col: 8.3 },
  p: { row: 1, col: 9.3 },
  a: { row: 2, col: 0.6 },
  s: { row: 2, col: 1.6 },
  d: { row: 2, col: 2.6 },
  f: { row: 2, col: 3.6 },
  g: { row: 2, col: 4.6 },
  h: { row: 2, col: 5.6 },
  j: { row: 2, col: 6.6 },
  k: { row: 2, col: 7.6 },
  l: { row: 2, col: 8.6 },
  z: { row: 3, col: 1.1 },
  x: { row: 3, col: 2.1 },
  c: { row: 3, col: 3.1 },
  v: { row: 3, col: 4.1 },
  b: { row: 3, col: 5.1 },
  n: { row: 3, col: 6.1 },
  m: { row: 3, col: 7.1 },
};

/** Splits a string into Unicode code points so astral chars never count as two units. */
export function toCodePoints(input: string): Array<number> {
  const out: Array<number> = [];
  for (let i = 0; i < input.length; i++) {
    const code = input.codePointAt(i);
    if (code === undefined) continue;
    out.push(code);
    if (code > 0xffff) i += 1;
  }
  return out;
}

function initDlMatrix(m: number, n: number, inf: number): void {
  dlBuffer[0] = inf;
  for (let i = 0; i <= m; i++) {
    dlBuffer[(i + 1) * MATRIX_STRIDE] = inf;
    dlBuffer[(i + 1) * MATRIX_STRIDE + 1] = i;
  }
  for (let j = 0; j <= n; j++) {
    dlBuffer[j + 1] = inf;
    dlBuffer[MATRIX_STRIDE + j + 1] = j;
  }
}

function fillDlMatrix(
  a: ReadonlyArray<number>,
  b: ReadonlyArray<number>,
  maxDist: number,
  prefixMode: boolean
): number {
  const m = a.length;
  const n = b.length;
  const inf = m + n + 1;
  initDlMatrix(m, n, inf);
  const da = new Map<number, number>();

  for (let i = 1; i <= m; i++) {
    const ai = a[i - 1] ?? 0;
    let db = 0;
    let rowMin = inf;
    for (let j = 1; j <= n; j++) {
      const bj = b[j - 1] ?? 0;
      const i1 = da.get(bj) ?? 0;
      const j1 = db;
      const cost = ai === bj ? 0 : 1;
      if (cost === 0) db = j;

      const sub = (dlBuffer[i * MATRIX_STRIDE + j] ?? inf) + cost;
      const ins = (dlBuffer[(i + 1) * MATRIX_STRIDE + j] ?? inf) + 1;
      const del = (dlBuffer[i * MATRIX_STRIDE + j + 1] ?? inf) + 1;
      const trans =
        (dlBuffer[i1 * MATRIX_STRIDE + j1] ?? inf) +
        (i - i1 - 1) +
        1 +
        (j - j1 - 1);
      const cell = Math.min(sub, ins, del, trans);
      dlBuffer[(i + 1) * MATRIX_STRIDE + j + 1] = cell;
      if (cell < rowMin) rowMin = cell;
    }
    da.set(ai, i);
    if (!prefixMode && rowMin > maxDist) return maxDist + 1;
    if (prefixMode && rowMin > maxDist && i === m) return maxDist + 1;
  }

  if (!prefixMode) {
    const dist = dlBuffer[(m + 1) * MATRIX_STRIDE + n + 1] ?? inf;
    return dist > maxDist ? maxDist + 1 : dist;
  }
  let best = inf;
  const base = (m + 1) * MATRIX_STRIDE;
  for (let j = 0; j <= n; j++) {
    const val = dlBuffer[base + j + 1] ?? inf;
    if (val < best) best = val;
  }
  return best > maxDist ? maxDist + 1 : best;
}

/**
 * True unrestricted Damerau-Levenshtein distance (Lowrance & Wagner 1975) with
 * unit costs (`W_I = W_D = W_S = W_T = 1`, satisfying `2 * W_T >= W_I + W_D`).
 *
 * Returns `maxDist + 1` on early bailout or when either token exceeds the
 * pre-allocated buffer cap (48 code points).
 */
export function damerauLevenshtein(
  source: string,
  target: string,
  maxDist = MAX_DL_LEN
): number {
  if (source === target) return 0;
  const a = toCodePoints(source);
  const b = toCodePoints(target);
  if (a.length > MAX_DL_LEN || b.length > MAX_DL_LEN) return maxDist + 1;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  return fillDlMatrix(a, b, maxDist, false);
}

/**
 * Prefix true unrestricted Damerau-Levenshtein distance:
 * `min_{0 <= j <= n} d[m, j]`, used for interactive prefix+typo matching on
 * the final query token without penalizing untyped trailing characters.
 */
export function prefixDamerauLevenshtein(
  queryPrefix: string,
  target: string,
  maxDist = MAX_DL_LEN
): number {
  if (queryPrefix.length === 0) return 0;
  if (target.startsWith(queryPrefix)) return 0;
  const a = toCodePoints(queryPrefix);
  const b = toCodePoints(target);
  if (a.length > MAX_DL_LEN || b.length > MAX_DL_LEN) return maxDist + 1;
  if (a.length - b.length > maxDist) return maxDist + 1;
  return fillDlMatrix(a, b, maxDist, true);
}

function charSubPenalty(a: string, b: string): number {
  if (a === b) return 0;
  if (
    (a === '0' && b === 'o') ||
    (a === 'o' && b === '0') ||
    (a === '1' && (b === 'l' || b === 'i')) ||
    ((a === 'l' || a === 'i') && b === '1')
  ) {
    return 0.7;
  }
  const ca = QWERTY_COORDS[a];
  const cb = QWERTY_COORDS[b];
  if (ca === undefined || cb === undefined) return 1;
  const dist = Math.hypot(ca.row - cb.row, ca.col - cb.col);
  if (dist <= 1.15) return 0.65;
  if (dist <= 1.55) return 0.8;
  return 1;
}

/**
 * Stage-2 tie-breaker penalty combining US-QWERTY proximity and visual
 * lookalikes (`0/o`, `1/l/i`, `rn/m`). Lower means a more plausible typing
 * slip. Never loosens the Stage-1 unweighted integer distance cap.
 */
export function qwertyVisualTieBreakPenalty(
  query: string,
  candidate: string
): number {
  if (query === candidate) return 0;
  const normQ = query.replace(/rn/g, 'm');
  const normC = candidate.replace(/rn/g, 'm');
  if (normQ === normC) return 0.7;

  const qa = Array.from(query);
  const ca = Array.from(candidate);
  const minLen = Math.min(qa.length, ca.length);
  let penalty = Math.abs(qa.length - ca.length) * 0.85;
  let i = 0;

  while (i < minLen) {
    const qc = qa[i] ?? '';
    const cc = ca[i] ?? '';
    if (qc === cc) {
      i += 1;
      continue;
    }
    const qn = qa[i + 1];
    const cn = ca[i + 1];
    if (qn !== undefined && cn !== undefined && qc === cn && qn === cc) {
      penalty += 0.7;
      i += 2;
      continue;
    }
    penalty += charSubPenalty(qc, cc);
    i += 1;
  }
  return Number(penalty.toFixed(4));
}

function isAsciiWordChar(code: number): boolean {
  if (code >= 0x30 && code <= 0x39) return true;
  if (code >= 0x41 && code <= 0x5a) return true;
  if (code >= 0x61 && code <= 0x7a) return true;
  return code === 0x5f;
}

function isBoundaryValid(text: string, start: number, end: number): boolean {
  const firstUnit = text.charCodeAt(start);
  if (firstUnit > 0x7f) return true;
  if (start > 0 && isAsciiWordChar(text.charCodeAt(start - 1))) return false;
  const lastUnit = text.charCodeAt(end - 1);
  if (lastUnit > 0x7f) return true;
  if (end < text.length && isAsciiWordChar(text.charCodeAt(end))) return false;
  return true;
}

function clampToCodePointBoundary(text: string, index: number): number {
  const clamped = Math.max(0, Math.min(text.length, index));
  if (clamped === 0 || clamped === text.length) return clamped;
  const unit = text.charCodeAt(clamped);
  const prev = text.charCodeAt(clamped - 1);
  if (unit >= 0xdc00 && unit <= 0xdfff && prev >= 0xd800 && prev <= 0xdbff) {
    return clamped - 1;
  }
  return clamped;
}

function collectTermSpans(
  text: string,
  lowerText: string,
  term: string,
  out: Array<SearchHighlightSpan>
): void {
  const needle = term.toLowerCase();
  if (needle.length === 0) return;
  let from = 0;
  while (from <= lowerText.length - needle.length) {
    const idx = lowerText.indexOf(needle, from);
    if (idx === -1) break;
    const end = idx + needle.length;
    if (isBoundaryValid(lowerText, idx, end) || needle.length >= 4) {
      const safeStart = clampToCodePointBoundary(text, idx);
      const safeEnd = clampToCodePointBoundary(text, end);
      if (safeStart < safeEnd) {
        out.push({ start: safeStart, end: safeEnd });
      }
    }
    from = idx + Math.max(1, needle.length);
  }
}

function mergeSpans(
  spans: ReadonlyArray<SearchHighlightSpan>,
  maxSpans: number
): Array<SearchHighlightSpan> {
  if (spans.length === 0) return [];
  const sorted = [...spans].sort((a, b) =>
    a.start !== b.start ? a.start - b.start : b.end - a.end
  );
  const merged: Array<SearchHighlightSpan> = [];
  for (const span of sorted) {
    const last = merged[merged.length - 1];
    if (last !== undefined && span.start <= last.end) {
      merged[merged.length - 1] = {
        start: last.start,
        end: Math.max(last.end, span.end),
      };
    } else if (merged.length < maxSpans) {
      merged.push(span);
    } else {
      break;
    }
  }
  return merged;
}

/**
 * Finds safe, merged, sorted, non-overlapping UTF-16 code-unit highlight spans
 * for matched terms without dynamic `RegExp` construction. Caps output at
 * `MAX_HIGHLIGHT_SPANS` (32) and never splits surrogate pairs.
 */
export function computeMatchSpans(
  text: string,
  matchedTerms: ReadonlyArray<string>,
  maxSpans: number = MAX_HIGHLIGHT_SPANS
): Array<SearchHighlightSpan> {
  if (text.length === 0 || matchedTerms.length === 0 || maxSpans <= 0) {
    return [];
  }
  const lowerText = text.toLowerCase();
  if (lowerText.length !== text.length) {
    return computeUnicodeSafeSpans(text, matchedTerms, maxSpans);
  }
  const uniqueTerms = [...new Set(matchedTerms)]
    .map((term) => term.trim())
    .filter((term) => term.length > 0)
    .sort((a, b) => b.length - a.length);

  const raw: Array<SearchHighlightSpan> = [];
  for (const term of uniqueTerms) {
    collectTermSpans(text, lowerText, term, raw);
    if (raw.length >= maxSpans * 4) break;
  }
  return mergeSpans(raw, maxSpans);
}

function computeUnicodeSafeSpans(
  text: string,
  matchedTerms: ReadonlyArray<string>,
  maxSpans: number
): Array<SearchHighlightSpan> {
  const uniqueLower = [...new Set(matchedTerms)]
    .map((term) => term.trim().toLowerCase())
    .filter((term) => term.length > 0)
    .sort((a, b) => b.length - a.length);
  const raw: Array<SearchHighlightSpan> = [];
  const cpOffsets: Array<number> = [];
  const lowerChars: Array<string> = [];
  for (let i = 0; i < text.length;) {
    const code = text.codePointAt(i);
    if (code === undefined) break;
    const width = code > 0xffff ? 2 : 1;
    cpOffsets.push(i);
    lowerChars.push(text.slice(i, i + width).toLowerCase());
    i += width;
  }
  cpOffsets.push(text.length);
  for (const needle of uniqueLower) {
    const nChars = Array.from(needle);
    for (let i = 0; i <= lowerChars.length - nChars.length; i++) {
      let ok = true;
      for (let j = 0; j < nChars.length; j++) {
        if (lowerChars[i + j] !== nChars[j]) {
          ok = false;
          break;
        }
      }
      if (ok) {
        const start = cpOffsets[i] ?? 0;
        const end = cpOffsets[i + nChars.length] ?? text.length;
        if (start < end) raw.push({ start, end });
      }
    }
  }
  return mergeSpans(raw, maxSpans);
}
