import { htmlLang } from '@/lib/helpers/i18n';
import type { Locale } from '@/lib/types';
import {
  containsHan,
  isHanCodePoint,
  normalizeText,
} from '@/lib/search/normalize';

/**
 * Tokens that must never undergo edit-distance fuzzing or numeric splitting
 * because 1-edit changes alter meaning (`a11y`, `xs/xl`, `aa/aaa`, `v1/v2`).
 */
export const PROTECTED_NO_TYPO_TOKENS: ReadonlySet<string> = new Set([
  'a11y',
  'i18n',
  'l10n',
  'aa',
  'aaa',
  'am',
  'pm',
  'api',
  'aria',
  'cli',
  'cpu',
  'csp',
  'css',
  'dir',
  'faq',
  'fps',
  'hex',
  'hsl',
  'http',
  'ibm',
  'io',
  'json',
  'off',
  'oklch',
  'on',
  'or',
  'otp',
  'path',
  'pr',
  'rtl',
  'sdk',
  'sha',
  'tint',
  'tty',
  'ui',
  'url',
  'v1',
  'v2',
  'v3',
  'wai',
  'wcag',
  'xs',
  'sm',
  'md',
  'lg',
  'xl',
  'xxl',
  'xxs',
  'xxxl',
  '2xl',
  '3xl',
  'px',
  'dp',
  'sp',
  'ms',
  'rem',
  'em',
]);

/** False-prefix/suffix traps and English UI loanwords guarded from ID stemming. */
const ID_STEM_STOP_LIST: ReadonlySet<string> = new Set([
  'accordion',
  'avatar',
  'badge',
  'beberapa',
  'beranda',
  'border',
  'button',
  'card',
  'carousel',
  'checkbox',
  'color',
  'component',
  'components',
  'dark',
  'data',
  'date',
  'default',
  'demo',
  'detail',
  'dialog',
  'dimensi',
  'dinamis',
  'direction',
  'direktori',
  'disabled',
  'divider',
  'footer',
  'hanya',
  'header',
  'mengapa',
  'navigation',
  'parameter',
  'performa',
  'pertama',
  'preset',
  'progress',
  'radio',
  'scroll',
  'search',
  'select',
  'separator',
  'shadow',
  'sheet',
  'sidebar',
  'skeleton',
  'slider',
  'spacing',
  'switch',
  'table',
  'terbaru',
  'terhadap',
  'terkait',
  'terminal',
  'theme',
  'toast',
  'toggle',
  'token',
  'tooltip',
]);

const PURE_NUMERIC_RE = /^\d+(?:\.\d+)?$/;
const UNIT_NUMERIC_RE = /^\d+(?:\.\d+)?(?:px|dp|sp|ms|s|rem|em|vw|vh|xl|fr)$/;
const HEX_COLOR_RE = /^#?[0-9a-f]{3}(?:[0-9a-f]{3}|[0-9a-f]{5})?$/;
const VERSION_TOKEN_RE = /^v\d+(?:\.\d+)*$/;
const DELIMITER_SPLIT_RE = /[-_./:\\]+/;
const CASE_BOUNDARY_RE = /([a-z0-9])([A-Z])|([A-Z]+)([A-Z][a-z])/g;
const zhSegmenterCache = new Map<string, Intl.Segmenter>();

function getZhSegmenter(locale: Locale): Intl.Segmenter | null {
  if (locale !== 'cn') return null;
  const bcp47 = htmlLang('cn');
  const existing = zhSegmenterCache.get(bcp47);
  if (existing !== undefined) return existing;
  if (typeof Intl.Segmenter !== 'function') return null;
  const seg = new Intl.Segmenter(bcp47, { granularity: 'word' });
  zhSegmenterCache.set(bcp47, seg);
  return seg;
}

/**
 * Returns true when a normalized token must NOT be fuzzily edited:
 * length <= 3, Han ideographs, protected acronyms/sizes, pure numbers,
 * unit-attached numerics, hex colors, or version tokens.
 */
export function isNoTypoToken(token: string): boolean {
  if (
    token.length <= 3 ||
    containsHan(token) ||
    PROTECTED_NO_TYPO_TOKENS.has(token)
  ) {
    return true;
  }
  if (
    PURE_NUMERIC_RE.test(token) ||
    UNIT_NUMERIC_RE.test(token) ||
    VERSION_TOKEN_RE.test(token)
  ) {
    return true;
  }
  return (
    (token.startsWith('#') && HEX_COLOR_RE.test(token)) || /^\d/.test(token)
  );
}

/** Joins alphanumeric parts into one lowercase key without separators. */
export function buildJoinKey(parts: ReadonlyArray<string>): string {
  return parts
    .map((p) => p.toLowerCase())
    .filter((p) => p.length > 0 && !containsHan(p))
    .join('');
}

function splitCamelCase(raw: string): Array<string> {
  if (PROTECTED_NO_TYPO_TOKENS.has(raw.toLowerCase())) return [raw];
  return raw
    .replace(CASE_BOUNDARY_RE, '$1$3 $2$4')
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * `WordDelimiterGraph`-style identifier tokenizer: keeps exact identifier,
 * splits on delimiters (`-`, `_`, `.`, `/`, `:`) and case transitions, strips
 * optional leading `--` and `Just` prefixes, and emits a concatenated join key.
 */
export function splitIdentifierTokens(raw: string): Array<string> {
  const cleaned = raw.replace(/^[`'"([]+|[`'")\].,;:!?]+$/g, '');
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
  const withoutDashes = cleaned.replace(/^-+/, '');
  add(withoutDashes);
  const rawParts = withoutDashes.split(DELIMITER_SPLIT_RE).filter(Boolean);
  const subwords: Array<string> = [];
  for (const part of rawParts) {
    if (PROTECTED_NO_TYPO_TOKENS.has(part.toLowerCase())) {
      subwords.push(part.toLowerCase());
      add(part);
      continue;
    }
    for (const cp of splitCamelCase(part)) {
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

/**
 * Splits a Han run using `Intl.Segmenter('zh-Hans', { granularity: 'word' })`
 * plus overlapping bigrams (when run length >= 2); unigram only if length 1.
 */
export function segmentHanRun(
  run: string,
  locale: Locale = 'cn'
): Array<string> {
  const chars = Array.from(run);
  if (chars.length <= 1) return chars.length === 1 ? [run] : [];
  const out: Array<string> = [];
  const seen = new Set<string>();
  const add = (tok: string): void => {
    if (tok.length > 0 && !seen.has(tok)) {
      seen.add(tok);
      out.push(tok);
    }
  };
  const seg = getZhSegmenter(locale);
  if (seg !== null) {
    for (const part of seg.segment(run)) {
      if (part.isWordLike === true) add(part.segment);
    }
  }
  for (let i = 0; i < chars.length - 1; i++) {
    const first = chars[i];
    const second = chars[i + 1];
    if (first !== undefined && second !== undefined) add(first + second);
  }
  return out;
}

function stripIdSuffix(word: string): string | null {
  for (const suffix of ['kan', 'nya', 'an', 'i']) {
    if (word.endsWith(suffix)) {
      const root = word.slice(0, word.length - suffix.length);
      if (root.length >= 4) return root;
    }
  }
  return null;
}

function isVowel(ch: string): boolean {
  return ch === 'a' || ch === 'e' || ch === 'i' || ch === 'o' || ch === 'u';
}

function stripIdPrefix(word: string): string | null {
  const rules: ReadonlyArray<readonly [string, string]> = [
    ['meng', ''],
    ['meny', 's'],
    ['men', ''],
    ['mem', ''],
    ['peng', ''],
    ['peny', 's'],
    ['pen', ''],
    ['pem', ''],
    ['per', ''],
    ['ber', ''],
    ['ter', ''],
    ['di', ''],
    ['me', ''],
  ];
  for (const [prefix, baseRestore] of rules) {
    if (!word.startsWith(prefix)) continue;
    const rest = word.slice(prefix.length);
    const first = rest.charAt(0);
    let restore = baseRestore;
    if ((prefix === 'men' || prefix === 'pen') && isVowel(first)) restore = 't';
    else if ((prefix === 'mem' || prefix === 'pem') && isVowel(first))
      restore = 'p';
    const root = restore + rest;
    if (root.length >= 4) return root;
  }
  return null;
}

/**
 * Conservative Indonesian affix stemmer (Adriani et al. 2007 lineage) with
 * false-prefix/loanword protection. Always kept alongside surface tokens.
 */
export function stemIndonesianConservative(token: string): string | null {
  if (token.length < 6 || ID_STEM_STOP_LIST.has(token) || isNoTypoToken(token))
    return null;
  const afterPrefix = stripIdPrefix(token);
  if (afterPrefix !== null && !ID_STEM_STOP_LIST.has(afterPrefix)) {
    return stripIdSuffix(afterPrefix) ?? afterPrefix;
  }
  const afterSuffix = stripIdSuffix(token);
  return afterSuffix !== null && !ID_STEM_STOP_LIST.has(afterSuffix)
    ? afterSuffix
    : null;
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
  if (current.length > 0 && currentHan !== null)
    runs.push({ isHan: currentHan, text: current });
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

function emitAsciiChunk(
  rawChunk: string,
  locale: Locale,
  out: Array<AnalyzedToken>
): void {
  const words = normalizeText(rawChunk, locale)
    .split(/[^\p{L}\p{N}_#./:-]+/u)
    .filter(Boolean);
  const origWords = rawChunk.split(/[^\p{L}\p{N}_#./:-]+/u).filter(Boolean);
  for (let i = 0; i < words.length; i++) {
    const bare = (words[i] ?? '').replace(/^[-_./:]+|[-_./:]+$/g, '');
    if (bare.length === 0) continue;
    const origWord = origWords[i] ?? bare;
    const isCode = isLooksLikeCodeIdentifier(origWord);
    const idTokens = splitIdentifierTokens(origWord);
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
 * splitting at Han/ASCII boundaries without stemming code identifiers.
 */
export function tokenizeText(
  raw: string,
  locale: Locale
): Array<AnalyzedToken> {
  const out: Array<AnalyzedToken> = [];
  for (const run of splitScriptRuns(raw)) {
    if (run.isHan) {
      for (const tok of segmentHanRun(
        normalizeText(run.text, locale),
        locale
      )) {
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
 * up to `maxTokens`, preserving the final token for `prefixLast` matching.
 */
export function tokenizeQuery(
  sanitized: string,
  locale: Locale,
  maxTokens: number
): AnalyzedQuery {
  const primaryTokens: Array<AnalyzedToken> = [];
  const rawTokens: Array<string> = [];
  const seen = new Set<string>();
  const phraseText = normalizeText(sanitized, locale)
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
      for (const tok of segmentHanRun(normalizeText(run.text, locale), locale))
        push(tok, tok, true);
    } else {
      for (const rawWord of run.text
        .split(/[^\p{L}\p{N}_#./:-]+/u)
        .filter(Boolean)) {
        push(
          normalizeText(rawWord, locale).replace(/^[-_./:]+|[-_./:]+$/g, ''),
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
