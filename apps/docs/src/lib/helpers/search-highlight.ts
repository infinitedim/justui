import type { SearchHighlightSpan, SearchMatchTier } from '@/lib/search/types';

/** Hard cap on highlight spans rendered for a single search text block. */
export const MAX_HIGHLIGHT_SPANS = 32;

const MAX_MATCHED_HINT_LENGTH = 64;
const LEFT_EMPHASIS_BOUNDARY = new Set(' \t\n\r([{"\'');
const RIGHT_EMPHASIS_BOUNDARY = new Set(' \t\n\r)]}"\'.,;:!?');

/** Single plain-text slice produced for React highlight rendering. */
export interface HighlightSegment {
  readonly text: string;
  readonly highlight: boolean;
}

function isAsciiWordChar(code: number): boolean {
  return (
    (code >= 0x30 && code <= 0x39) ||
    (code >= 0x41 && code <= 0x5a) ||
    (code >= 0x61 && code <= 0x7a) ||
    code === 0x5f
  );
}

function isAsciiToken(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    if (value.charCodeAt(i) > 0x7f) return false;
  }
  return value.length > 0;
}

function isSurrogateSplit(text: string, index: number): boolean {
  if (index <= 0 || index >= text.length) return false;
  const prev = text.charCodeAt(index - 1);
  const curr = text.charCodeAt(index);
  return prev >= 0xd800 && prev <= 0xdbff && curr >= 0xdc00 && curr <= 0xdfff;
}

function stripLinksLinear(value: string): string {
  let out = '';
  let closeBracket = -1;
  let closeParen = -1;
  let i = 0;

  while (i < value.length) {
    if (value.charCodeAt(i) !== 0x5b) {
      out += value[i];
      i += 1;
      continue;
    }
    if (closeBracket <= i) {
      closeBracket = value.indexOf(']', i + 1);
      if (closeBracket === -1) {
        out += value.slice(i);
        break;
      }
    }
    if (closeBracket > i + 1 && value.charCodeAt(closeBracket + 1) === 0x28) {
      if (closeParen < closeBracket + 2) {
        closeParen = value.indexOf(')', closeBracket + 2);
        if (closeParen === -1) {
          out += value.slice(i);
          break;
        }
      }
      if (closeParen > closeBracket + 2) {
        out += value.slice(i + 1, closeBracket);
        i = closeParen + 1;
        continue;
      }
    }
    out += '[';
    i += 1;
  }

  return out;
}

function stripEmphasisLinear(value: string): string {
  let out = '';
  let lastChar = '';
  let i = 0;

  while (i < value.length) {
    const ch = value[i];
    if (ch !== '_') {
      out += ch;
      lastChar = ch ?? '';
      i += 1;
      continue;
    }
    let runEnd = i;
    while (runEnd < value.length && value[runEnd] === '_') runEnd += 1;
    const runLen = runEnd - i;
    const leftOk =
      lastChar.length === 0 || LEFT_EMPHASIS_BOUNDARY.has(lastChar);

    if (leftOk) {
      const closeStart = value.indexOf('_', runEnd);
      if (closeStart > runEnd) {
        let closeEnd = closeStart;
        while (closeEnd < value.length && value[closeEnd] === '_')
          closeEnd += 1;
        const next = closeEnd < value.length ? value[closeEnd] : undefined;
        const rightOk = next === undefined || RIGHT_EMPHASIS_BOUNDARY.has(next);
        if (closeEnd - closeStart === runLen && rightOk) {
          out += value.slice(runEnd, closeStart);
          lastChar = value.charAt(closeStart - 1);
          i = closeEnd;
          continue;
        }
      }
    }

    out += value.slice(i, runEnd);
    lastChar = '_';
    i = runEnd;
  }

  return out;
}

/**
 * Strips inline Markdown links, code ticks, and emphasis markers in strictly
 * linear O(N) time while preserving identifiers such as `snake_case`.
 */
export function stripInlineMd(value: string): string {
  if (value.length === 0) return '';
  const withoutLinks = stripLinksLinear(value);
  const withoutTicksAndStars = withoutLinks.replace(/[`*]/g, '');
  const withoutEmphasis = stripEmphasisLinear(withoutTicksAndStars);
  return withoutEmphasis.replace(/\s+/g, ' ').trim();
}

/**
 * Clamps, aligns to UTF-16 code-point boundaries, sorts, merges overlapping
 * spans, and caps output at `maxSpans`.
 */
export function normalizeSpans(
  text: string,
  spans: readonly SearchHighlightSpan[],
  maxSpans: number = MAX_HIGHLIGHT_SPANS
): Array<SearchHighlightSpan> {
  const safeMax = Number.isFinite(maxSpans) ? Math.floor(maxSpans) : 0;
  if (text.length === 0 || spans.length === 0 || safeMax <= 0) return [];
  const valid: Array<SearchHighlightSpan> = [];
  const scanCap = Math.min(spans.length, safeMax * 4);

  for (let i = 0; i < scanCap; i += 1) {
    const span = spans[i];
    if (!span || !Number.isFinite(span.start) || !Number.isFinite(span.end)) {
      continue;
    }
    let start = Math.max(0, Math.min(text.length, Math.floor(span.start)));
    let end = Math.max(0, Math.min(text.length, Math.floor(span.end)));
    if (isSurrogateSplit(text, start)) start -= 1;
    if (isSurrogateSplit(text, end)) end += 1;
    if (end <= start) continue;
    valid.push({ start, end });
  }

  valid.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: Array<SearchHighlightSpan> = [];
  for (const span of valid) {
    const prev = merged[merged.length - 1];
    if (prev !== undefined && span.start <= prev.end) {
      merged[merged.length - 1] = {
        start: prev.start,
        end: Math.max(prev.end, span.end),
      };
      continue;
    }
    if (merged.length >= safeMax) break;
    merged.push(span);
  }
  return merged;
}

/**
 * Splits plain text into alternating plain and highlighted segments without
 * HTML parsing, `dangerouslySetInnerHTML`, or dynamic regular expressions.
 */
export function sliceHighlightSegments(
  text: string,
  spans: readonly SearchHighlightSpan[] | undefined,
  maxSpans: number = MAX_HIGHLIGHT_SPANS
): Array<HighlightSegment> {
  if (text.length === 0) return [];
  if (spans === undefined || spans.length === 0 || maxSpans <= 0) {
    return [{ text, highlight: false }];
  }
  const normalized = normalizeSpans(text, spans, maxSpans);
  if (normalized.length === 0) {
    return [{ text, highlight: false }];
  }

  const segments: Array<HighlightSegment> = [];
  let cursor = 0;
  for (const span of normalized) {
    if (span.start > cursor) {
      segments.push({ text: text.slice(cursor, span.start), highlight: false });
    }
    segments.push({ text: text.slice(span.start, span.end), highlight: true });
    cursor = span.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlight: false });
  }
  return segments;
}

interface LowerWithOffsets {
  readonly lower: string;
  readonly startMap: Array<number>;
  readonly endMap: Array<number>;
}

function buildLowerWithOffsets(text: string): LowerWithOffsets {
  let lower = '';
  const startMap: Array<number> = [];
  const endMap: Array<number> = [];
  let i = 0;

  while (i < text.length) {
    const cp = text.codePointAt(i) ?? 0;
    const width = cp > 0xffff ? 2 : 1;
    const folded = text.slice(i, i + width).toLowerCase();
    for (let j = 0; j < folded.length; j += 1) {
      startMap.push(i);
      endMap.push(i + width);
    }
    lower += folded;
    i += width;
  }

  return { lower, startMap, endMap };
}

function hasShortWordBoundary(
  lowerText: string,
  pos: number,
  length: number
): boolean {
  const before = pos > 0 ? lowerText.charCodeAt(pos - 1) : 0;
  const after =
    pos + length < lowerText.length ? lowerText.charCodeAt(pos + length) : 0;
  return !isAsciiWordChar(before) && !isAsciiWordChar(after);
}

/**
 * Finds case-insensitive literal occurrences of `terms` using `indexOf` (no
 * `RegExp`) with Unicode offset mapping and strict span caps.
 */
export function findLiteralTermSpans(
  text: string,
  terms: readonly string[] | undefined,
  maxSpans: number = MAX_HIGHLIGHT_SPANS
): Array<SearchHighlightSpan> {
  const safeMax = Number.isFinite(maxSpans) ? Math.floor(maxSpans) : 0;
  if (
    text.length === 0 ||
    terms === undefined ||
    terms.length === 0 ||
    safeMax <= 0
  ) {
    return [];
  }
  const simpleLower = text.toLowerCase();
  const mapped =
    simpleLower.length === text.length
      ? undefined
      : buildLowerWithOffsets(text);
  const haystack = mapped ? mapped.lower : simpleLower;
  const raw: Array<SearchHighlightSpan> = [];
  const rawCap = Math.floor(maxSpans) * 4;
  const termCap = Math.min(terms.length, MAX_HIGHLIGHT_SPANS);
  const seenNeedles = new Set<string>();

  for (let t = 0; t < termCap; t += 1) {
    const needle = (terms[t] ?? '').trim().toLowerCase();
    if (needle.length === 0 || seenNeedles.has(needle)) continue;
    seenNeedles.add(needle);
    const enforceBoundary = needle.length <= 2 && isAsciiToken(needle);
    let from = 0;

    while (raw.length < rawCap) {
      const idx = haystack.indexOf(needle, from);
      if (idx === -1) break;
      from = idx + Math.max(1, needle.length);
      if (
        enforceBoundary &&
        !hasShortWordBoundary(haystack, idx, needle.length)
      ) {
        continue;
      }
      if (mapped !== undefined) {
        const start = mapped.startMap[idx];
        const end = mapped.endMap[idx + needle.length - 1];
        if (start !== undefined && end !== undefined) {
          raw.push({ start, end });
        }
      } else {
        raw.push({ start: idx, end: idx + needle.length });
      }
    }
    if (raw.length >= rawCap) break;
  }

  return normalizeSpans(text, raw, maxSpans);
}

/**
 * Aligns server highlight spans onto stripped or summarized display strings,
 * falling back to literal `indexOf` matching for `rawSpans` slices and
 * `matchedTerms` so table rows and fuzzy matches stay accurately highlighted.
 */
export function remapSpansForDisplay(
  rawText: string,
  displayText: string,
  rawSpans: readonly SearchHighlightSpan[] | undefined,
  matchedTerms: readonly string[] | undefined,
  maxSpans: number = MAX_HIGHLIGHT_SPANS
): Array<SearchHighlightSpan> {
  const safeMax = Number.isFinite(maxSpans) ? Math.floor(maxSpans) : 0;
  if (displayText.length === 0 || safeMax <= 0) return [];
  if (
    rawText === displayText &&
    rawSpans !== undefined &&
    rawSpans.length > 0
  ) {
    return normalizeSpans(displayText, rawSpans, safeMax);
  }

  const candidates: Array<string> = [];
  if (rawSpans !== undefined && rawSpans.length > 0) {
    for (const span of normalizeSpans(rawText, rawSpans, safeMax)) {
      const clean = stripInlineMd(rawText.slice(span.start, span.end));
      if (clean.length > 0) candidates.push(clean);
    }
  }
  if (matchedTerms !== undefined) {
    const termCap = Math.min(matchedTerms.length, MAX_HIGHLIGHT_SPANS);
    for (let i = 0; i < termCap; i += 1) {
      const clean = stripInlineMd(matchedTerms[i] ?? '');
      if (clean.length > 0) candidates.push(clean);
    }
  }
  return findLiteralTermSpans(displayText, candidates, safeMax);
}

/**
 * Returns the matched canonical term to display as a subtle hint only when a
 * row came from an alias or fuzzy match (tier >= 4) absent from the query and
 * from any already-displayed `correctedQuery` banner tokens.
 */
export function getMatchedHintTerm(
  query: string,
  matchedTerms: readonly string[] | undefined,
  tier: SearchMatchTier | undefined,
  correctedQuery?: string | null
): string | null {
  if (tier === undefined || tier < 4 || matchedTerms === undefined) return null;
  const normalizedQuery = query.trim().toLowerCase();
  const correctedTokens = new Set(
    (correctedQuery ?? '')
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter((token) => token.length > 0)
  );
  const cap = Math.min(matchedTerms.length, MAX_HIGHLIGHT_SPANS);
  for (let i = 0; i < cap; i += 1) {
    const term = (matchedTerms[i] ?? '').trim();
    const lowerTerm = term.toLowerCase();
    if (
      term.length === 0 ||
      normalizedQuery.includes(lowerTerm) ||
      correctedTokens.has(lowerTerm)
    ) {
      continue;
    }
    if (term.length <= MAX_MATCHED_HINT_LENGTH) return term;
    const prev = term.charCodeAt(MAX_MATCHED_HINT_LENGTH - 1);
    const end =
      prev >= 0xd800 && prev <= 0xdbff
        ? MAX_MATCHED_HINT_LENGTH - 1
        : MAX_MATCHED_HINT_LENGTH;
    return term.slice(0, end);
  }
  return null;
}
