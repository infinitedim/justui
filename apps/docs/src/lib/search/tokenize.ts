import type { Locale } from '@/lib/types';
import {
  containsHan,
  isHanCodePoint,
  normalizePunctuation,
  normalizeQueryText,
  stripControlAndBidiChars,
  stripInlineCodeLangMarkers,
  stripLatinDiacritics,
} from '@/lib/search/normalize';
import {
  isNoTypoToken,
  PROTECTED_NO_TYPO_TOKENS,
  segmentHanRun,
  stemIndonesianConservative,
} from '@/lib/search/tokenize-stem';

export {
  isNoTypoToken,
  PROTECTED_NO_TYPO_TOKENS,
  segmentHanRun,
  stemIndonesianConservative,
};

const DELIMITER_SPLIT_RE = /[-_./:\\]+/;
const MAX_CAMEL_SPLIT_LEN = 128;
const WORD_SPLIT_RE = /[^\p{L}\p{N}_#./:-]+/u;

const LEADING_TRIM = new Set(['`', "'", '"', '(', '[']);
const TRAILING_TRIM = new Set([
  '`',
  "'",
  '"',
  ')',
  ']',
  '.',
  ',',
  ';',
  ':',
  '!',
  '?',
]);

function trimEdgePunctuation(raw: string): string {
  let start = 0;
  let end = raw.length;
  while (start < end && LEADING_TRIM.has(raw.charAt(start))) start += 1;
  while (end > start && TRAILING_TRIM.has(raw.charAt(end - 1))) end -= 1;
  return raw.slice(start, end);
}

function isLowerOrDigit(code: number): boolean {
  return (code >= 0x30 && code <= 0x39) || (code >= 0x61 && code <= 0x7a);
}

function isUpperAscii(code: number): boolean {
  return code >= 0x41 && code <= 0x5a;
}

function isLowerAscii(code: number): boolean {
  return code >= 0x61 && code <= 0x7a;
}

function splitCamelCaseLinear(raw: string): Array<string> {
  if (raw.length === 0) return [];
  if (
    raw.length > MAX_CAMEL_SPLIT_LEN ||
    PROTECTED_NO_TYPO_TOKENS.has(raw.toLowerCase())
  ) {
    return [raw];
  }
  const out: Array<string> = [];
  let start = 0;
  for (let i = 1; i < raw.length; i++) {
    const prev = raw.charCodeAt(i - 1);
    const curr = raw.charCodeAt(i);
    const next = i + 1 < raw.length ? raw.charCodeAt(i + 1) : 0;
    const lowerToUpper = isLowerOrDigit(prev) && isUpperAscii(curr);
    const acronymEnd =
      isUpperAscii(prev) && isUpperAscii(curr) && isLowerAscii(next);
    if (lowerToUpper || acronymEnd) {
      out.push(raw.slice(start, i));
      start = i;
    }
  }
  out.push(raw.slice(start));
  return out;
}

/** Joins alphanumeric parts into one lowercase key without separators. */
export function buildJoinKey(parts: ReadonlyArray<string>): string {
  return parts
    .map((p) => p.toLowerCase())
    .filter((p) => p.length > 0 && !containsHan(p))
    .join('');
}

/**
 * `WordDelimiterGraph`-style identifier tokenizer using strictly linear scans:
 * keeps exact identifier, splits on delimiters and case transitions, strips
 * optional leading `--` and `Just` prefixes, and emits a concatenated join key.
 */
export function splitIdentifierTokens(raw: string): Array<string> {
  const cleaned = trimEdgePunctuation(raw);
  if (cleaned.length === 0) return [];
  const tokens: Array<string> = [];
  const seen = new Set<string>();
  const add = (tok: string): void => {
    const low = tok.toLowerCase();
    if (low.length > 0 && !seen.has(low)) {
      seen.add(low);
      tokens.push(low);
    }
  };
  let dashIdx = 0;
  while (dashIdx < cleaned.length && cleaned.charAt(dashIdx) === '-')
    dashIdx += 1;
  const withoutDashes = cleaned.slice(dashIdx);
  add(withoutDashes);

  const rawParts = withoutDashes.split(DELIMITER_SPLIT_RE).filter(Boolean);
  const subwords: Array<string> = [];
  for (const part of rawParts) {
    if (PROTECTED_NO_TYPO_TOKENS.has(part.toLowerCase())) {
      subwords.push(part.toLowerCase());
      add(part);
      continue;
    }
    for (const cp of splitCamelCaseLinear(part)) {
      subwords.push(cp.toLowerCase());
      add(cp);
    }
  }
  if (subwords.length >= 2) {
    add(buildJoinKey(subwords));
    if (subwords[0] === 'just') add(buildJoinKey(subwords.slice(1)));
  }
  if (
    rawParts.length === 1 &&
    withoutDashes.startsWith('Just') &&
    withoutDashes.length > 5
  ) {
    add(withoutDashes.slice(4));
  }
  return tokens;
}

interface ScriptRun {
  readonly isHan: boolean;
  readonly text: string;
}

function splitScriptRuns(input: string): Array<ScriptRun> {
  const runs: Array<ScriptRun> = [];
  let current = '';
  let currentHan: boolean | null = null;
  for (const ch of input) {
    const code = ch.codePointAt(0);
    if (code === undefined) continue;
    const han = isHanCodePoint(code);
    if (currentHan === null || currentHan === han) {
      current += ch;
      currentHan = han;
    } else {
      runs.push({ isHan: currentHan, text: current });
      current = ch;
      currentHan = han;
    }
  }
  if (current.length > 0 && currentHan !== null) {
    runs.push({ isHan: currentHan, text: current });
  }
  return runs;
}

/** Structured token emitted for indexing or query evaluation. */
export interface AnalyzedToken {
  readonly term: string;
  readonly isDerived: boolean;
  readonly isStem: boolean;
  readonly isHan: boolean;
  readonly noTypo: boolean;
}

function isLooksLikeCodeIdentifier(raw: string): boolean {
  return (
    raw.startsWith('--') ||
    /[._:/-]/.test(raw) ||
    /[a-z][A-Z]/.test(raw) ||
    raw.startsWith('Just')
  );
}

function trimEdgeDelimiters(word: string): string {
  let start = 0;
  let end = word.length;
  const isDelim = (ch: string): boolean =>
    ch === '-' || ch === '_' || ch === '.' || ch === '/' || ch === ':';
  while (start < end && isDelim(word.charAt(start))) start += 1;
  while (end > start && isDelim(word.charAt(end - 1))) end -= 1;
  return word.slice(start, end);
}

function emitAsciiChunk(
  rawChunk: string,
  locale: Locale,
  out: Array<AnalyzedToken>
): void {
  const prepared = normalizePunctuation(
    stripControlAndBidiChars(
      stripInlineCodeLangMarkers(rawChunk),
      true
    ).normalize('NFKC')
  );
  for (const origWord of prepared.split(WORD_SPLIT_RE).filter(Boolean)) {
    const bare = trimEdgeDelimiters(
      stripLatinDiacritics(origWord).toLowerCase()
    );
    if (bare.length === 0) continue;
    const isCode = isLooksLikeCodeIdentifier(origWord);
    const idTokens = splitIdentifierTokens(origWord).map((tok) =>
      stripLatinDiacritics(tok)
    );
    const primary = isCode ? (idTokens[0] ?? bare) : bare;
    out.push({
      term: primary,
      isDerived: false,
      isStem: false,
      isHan: false,
      noTypo: isNoTypoToken(primary),
    });
    for (const sub of idTokens) {
      if (sub === primary || sub.length === 0) continue;
      out.push({
        term: sub,
        isDerived: true,
        isStem: false,
        isHan: false,
        noTypo: isNoTypoToken(sub),
      });
    }
    if (locale === 'id' && !isCode) {
      const stem = stemIndonesianConservative(primary);
      if (stem !== null && stem !== primary) {
        out.push({
          term: stem,
          isDerived: true,
          isStem: true,
          isHan: false,
          noTypo: isNoTypoToken(stem),
        });
      }
    }
  }
}

/**
 * Extracts normalized tokens from document text across `en`, `id`, and `cn`,
 * splitting at Han/ASCII boundaries without stemming code identifiers or
 * re-decoding HTML entities.
 */
export function tokenizeText(
  raw: string,
  locale: Locale
): Array<AnalyzedToken> {
  const out: Array<AnalyzedToken> = [];
  for (const run of splitScriptRuns(raw)) {
    if (run.isHan) {
      const folded = normalizeQueryText(run.text, locale, run.text.length + 16);
      for (const tok of segmentHanRun(folded, locale)) {
        out.push({
          term: tok,
          isDerived: false,
          isStem: false,
          isHan: true,
          noTypo: true,
        });
      }
    } else {
      emitAsciiChunk(run.text, locale, out);
    }
  }
  return out;
}

/** Result of analyzing a sanitized user search query. */
export interface AnalyzedQuery {
  readonly primaryTokens: readonly AnalyzedToken[];
  readonly phraseText: string;
  readonly rawTokens: readonly string[];
}

/**
 * Tokenizes a sanitized user query into deduplicated ordered primary tokens
 * up to `maxTokens`, never decoding HTML entities and capping NFKC expansion.
 */
export function tokenizeQuery(
  sanitized: string,
  locale: Locale,
  maxTokens: number
): AnalyzedQuery {
  const primaryTokens: Array<AnalyzedToken> = [];
  const rawTokens: Array<string> = [];
  const seen = new Set<string>();
  const phraseText = normalizeQueryText(sanitized, locale)
    .replace(/\s+/g, ' ')
    .trim();
  const push = (term: string, raw: string, isHan: boolean): void => {
    if (
      primaryTokens.length >= maxTokens ||
      term.length === 0 ||
      seen.has(term)
    )
      return;
    seen.add(term);
    rawTokens.push(raw);
    primaryTokens.push({
      term,
      isDerived: false,
      isStem: false,
      isHan,
      noTypo: isHan || isNoTypoToken(term),
    });
  };
  for (const run of splitScriptRuns(sanitized)) {
    if (primaryTokens.length >= maxTokens) break;
    if (run.isHan) {
      for (const tok of segmentHanRun(
        normalizeQueryText(run.text, locale),
        locale
      )) {
        push(tok, tok, true);
      }
    } else {
      for (const rawWord of run.text.split(WORD_SPLIT_RE).filter(Boolean)) {
        push(
          trimEdgeDelimiters(normalizeQueryText(rawWord, locale)),
          rawWord,
          false
        );
      }
    }
  }
  return { primaryTokens, phraseText, rawTokens };
}

/** Extracts normalized slug tokens and join keys from a docs URL path. */
export function extractSlugTokens(url: string): Array<string> {
  const [pathname = ''] = url.split(/[?#]/, 1);
  const parts = pathname.split('/').filter(Boolean);
  const docsIdx = parts.indexOf('docs');
  const relevant = docsIdx >= 0 ? parts.slice(docsIdx + 1) : parts;
  const out: Array<string> = [];
  const seen = new Set<string>();
  const add = (tok: string): void => {
    const low = tok.toLowerCase();
    if (low.length > 0 && !seen.has(low)) {
      seen.add(low);
      out.push(low);
    }
  };
  const last = relevant[relevant.length - 1];
  if (last !== undefined)
    for (const tok of splitIdentifierTokens(last)) add(tok);
  for (const seg of relevant) {
    if (seg === 'components' || seg === 'guides' || seg === 'tokens') continue;
    for (const tok of splitIdentifierTokens(seg)) add(tok);
  }
  return out;
}
