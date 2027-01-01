import {
  MAX_HIGHLIGHT_SPANS,
  type SearchHighlightSpan,
} from '@/lib/search/types';

function isAsciiWordChar(code: number): boolean {
  if (code >= 0x30 && code <= 0x39) return true;
  if (code >= 0x41 && code <= 0x5a) return true;
  if (code >= 0x61 && code <= 0x7a) return true;
  return code === 0x5f;
}

function isBoundaryValid(text: string, start: number, end: number): boolean {
  const startOk =
    text.charCodeAt(start) > 0x7f ||
    start === 0 ||
    !isAsciiWordChar(text.charCodeAt(start - 1));
  const endOk =
    text.charCodeAt(end - 1) > 0x7f ||
    end === text.length ||
    !isAsciiWordChar(text.charCodeAt(end));
  return startOk && endOk;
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
  out: Array<SearchHighlightSpan>,
  rawCap: number
): void {
  const needle = term.toLowerCase();
  if (needle.length === 0) return;
  let from = 0;
  while (from <= lowerText.length - needle.length && out.length < rawCap) {
    const idx = lowerText.indexOf(needle, from);
    if (idx === -1) break;
    const end = idx + needle.length;
    if (isBoundaryValid(lowerText, idx, end) || needle.length >= 4) {
      const safeStart = clampToCodePointBoundary(text, idx);
      const safeEnd = clampToCodePointBoundary(text, end);
      if (safeStart < safeEnd) out.push({ start: safeStart, end: safeEnd });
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

function buildFoldedCodePointMap(text: string): {
  chars: Array<string>;
  starts: Array<number>;
  ends: Array<number>;
} {
  const chars: Array<string> = [];
  const starts: Array<number> = [];
  const ends: Array<number> = [];
  for (let i = 0; i < text.length;) {
    const code = text.codePointAt(i);
    if (code === undefined) break;
    const width = code > 0xffff ? 2 : 1;
    const lowered = text.slice(i, i + width).toLowerCase();
    for (const ch of Array.from(lowered)) {
      if (ch === '\u0307' && chars[chars.length - 1] === 'i') continue;
      chars.push(ch);
      starts.push(i);
      ends.push(i + width);
    }
    i += width;
  }
  return { chars, starts, ends };
}

function normalizeNeedleChars(needle: string): Array<string> {
  const out: Array<string> = [];
  for (const ch of Array.from(needle.toLowerCase())) {
    if (ch === '\u0307' && out[out.length - 1] === 'i') continue;
    out.push(ch);
  }
  return out;
}

function computeUnicodeSafeSpans(
  text: string,
  uniqueLower: ReadonlyArray<string>,
  maxSpans: number
): Array<SearchHighlightSpan> {
  const { chars, starts, ends } = buildFoldedCodePointMap(text);
  const raw: Array<SearchHighlightSpan> = [];
  const rawCap = maxSpans * 4;
  for (const needle of uniqueLower) {
    const nChars = normalizeNeedleChars(needle);
    if (nChars.length === 0) continue;
    for (
      let i = 0;
      i <= chars.length - nChars.length && raw.length < rawCap;
      i++
    ) {
      let ok = true;
      for (let j = 0; j < nChars.length; j++) {
        if (chars[i + j] !== nChars[j]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const start = starts[i] ?? 0;
      const end = ends[i + nChars.length - 1] ?? text.length;
      if (
        start < end &&
        (isBoundaryValid(text, start, end) || needle.length >= 4)
      ) {
        raw.push({ start, end });
      }
    }
    if (raw.length >= rawCap) break;
  }
  return mergeSpans(raw, maxSpans);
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
  if (text.length === 0 || matchedTerms.length === 0 || !(maxSpans > 0)) {
    return [];
  }
  const uniqueLower = [
    ...new Set(matchedTerms.map((term) => term.trim().toLowerCase())),
  ]
    .filter((term) => term.length > 0)
    .sort((a, b) => b.length - a.length);
  if (uniqueLower.length === 0) return [];
  const lowerText = text.toLowerCase();
  const hasExpandingNeedle = uniqueLower.some(
    (t) => t.includes('\u0307') || t.includes('\u0130')
  );
  if (lowerText.length !== text.length || hasExpandingNeedle) {
    return computeUnicodeSafeSpans(text, uniqueLower, maxSpans);
  }
  const raw: Array<SearchHighlightSpan> = [];
  const rawCap = maxSpans * 4;
  for (const term of uniqueLower) {
    collectTermSpans(text, lowerText, term, raw, rawCap);
    if (raw.length >= rawCap) break;
  }
  return mergeSpans(raw, maxSpans);
}
