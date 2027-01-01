import type { Locale } from '@/lib/types';
import { MAX_QUERY_LENGTH } from '@/lib/search/types';

const INLINE_CODE_LANG_RE = /\{:[a-z0-9_-]+\}/gi;
const NUMERIC_ENTITY_RE = /&#(x[0-9a-f]{1,6}|[0-9]{1,7});/gi;
const COMBINING_MARK_RE = /\p{M}/u;
const HAN_CODE_POINT_RE = /\p{Script=Han}/u;

/** Compact Traditional-to-Simplified map for high-frequency UI search terms. */
const TRAD_TO_SIMP: Readonly<Record<string, string>> = {
  '\u9215': '\u94ae',
  '\u7d44': '\u7ec4',
  '\u984f': '\u989c',
  '\u5c0d': '\u5bf9',
  '\u8a71': '\u8bdd',
  '\u5716': '\u56fe',
  '\u6a19': '\u6807',
  '\u958b': '\u5f00',
  '\u95dc': '\u5173',
  '\u55ae': '\u5355',
  '\u984c': '\u9898',
  '\u9810': '\u9884',
  '\u8a2d': '\u8bbe',
  '\u65b7': '\u65ad',
  '\u9ede': '\u70b9',
  '\u9078': '\u9009',
  '\u64c7': '\u62e9',
  '\u908a': '\u8fb9',
  '\u8f2a': '\u8f6e',
  '\u8907': '\u590d',
  '\u62bd': '\u62bd',
  '\u5c5c': '\u5c49',
  '\u5c64': '\u5c42',
  '\u5f48': '\u5f39',
  '\u8a0a': '\u8baf',
  '\u63d0': '\u63d0',
  '\u901a': '\u901a',
  '\u7c64': '\u7b7e',
  '\u9801': '\u9875',
  '\u52d5': '\u52a8',
  '\u689d': '\u6761',
  '\u9032': '\u8fdb',
  '\u5207': '\u5207',
  '\u63db': '\u6362',
  '\u6efe': '\u6eda',
  '\u5340': '\u533a',
  '\u6578': '\u6570',
  '\u64da': '\u636e',
  '\u9762': '\u9762',
  '\u5c51': '\u5c51',
  '\u5c0e': '\u5bfc',
  '\u982d': '\u5934',
  '\u9670': '\u9634',
  '\u5713': '\u5706',
  '\u9593': '\u95f4',
  '\u8b8a': '\u53d8',
  '\u7a97': '\u7a97',
  '\u8f38': '\u8f93',
  '\u5668': '\u5668',
  '\u90e8': '\u90e8',
  '\u683c': '\u683c',
  '\u7dda': '\u7ebf',
  '\u8f15': '\u8f7b',
  '\u8a9e': '\u8bed',
  '\u61c9': '\u5e94',
  '\u97ff': '\u54cd',
  '\u96aa': '\u9669',
  '\u96a8': '\u968f',
  '\u8abf': '\u8c03',
  '\u6574': '\u6574',
  '\u66f4': '\u66f4',
  '\u969c': '\u969c',
  '\u7919': '\u788d',
  '\u6392': '\u6392',
  '\u7c21': '\u7b80',
  '\u898f': '\u89c4',
  '\u7d04': '\u7ea6',
  '\u9375': '\u952e',
  '\u76e4': '\u76d8',
  '\u986f': '\u663e',
  '\u96b1': '\u9690',
  '\u5167': '\u5185',
  '\u5230': '\u5230',
  '\u5be6': '\u5b9e',
  '\u9ad4': '\u4f53',
  '\u70ba': '\u4e3a',
  '\u8207': '\u4e0e',
  '\u904e': '\u8fc7',
  '\u5f9e': '\u4ece',
  '\u6b65': '\u6b65',
  '\u9a5f': '\u9aa4',
  '\u96c6': '\u96c6',
  '\u6846': '\u6846',
  '\u593e': '\u5939',
  '\u5c0f': '\u5c0f',
  '\u64cd': '\u64cd',
  '\u932f': '\u9519',
  '\u8aa4': '\u8bef',
  '\u8cc7': '\u8d44',
  '\u6599': '\u6599',
  '\u6b04': '\u680f',
  '\u8a08': '\u8ba1',
  '\u7b49': '\u7b49',
  '\u5408': '\u5408',
  '\u6e2c': '\u6d4b',
  '\u8a66': '\u8bd5',
  '\u6a21': '\u6a21',
  '\u614b': '\u6001',
  '\u50b3': '\u4f20',
  '\u905e': '\u9012',
  '\u6642': '\u65f6',
  '\u9418': '\u949f',
  '\u6c23': '\u6c14',
  '\u89d2': '\u89d2',
  '\u6298': '\u6298',
  '\u758a': '\u53e0',
  '\u5b89': '\u5b89',
  '\u88dd': '\u88c5',
  '\u9700': '\u9700',
  '\u500b': '\u4e2a',
  '\u9077': '\u8fc1',
  '\u5f8c': '\u540e',
  '\u8a8d': '\u8ba4',
  '\u8b58': '\u8bc6',
  '\u6b0a': '\u6743',
  '\u7372': '\u83b7',
  '\u5f97': '\u5f97',
  '\u641c': '\u641c',
  '\u5c0b': '\u5bfb',
  '\u67e5': '\u67e5',
  '\u8a3b': '\u6ce8',
  '\u518a': '\u518c',
  '\u7de8': '\u7f16',
  '\u8f2f': '\u8f91',
  '\u6230': '\u6218',
  '\u65b9': '\u65b9',
  '\u672c': '\u672c',
  '\u5c08': '\u4e13',
  '\u696d': '\u4e1a',
  '\u9577': '\u957f',
  '\u9ad8': '\u9ad8',
  '\u5bec': '\u5bbd',
  '\u6253': '\u6253',
  '\u89bd': '\u89c8',
};

function isAllowedControl(code: number): boolean {
  return code === 0x09 || code === 0x0a || code === 0x0d;
}

function isInvisibleOrBidi(code: number): boolean {
  if (code >= 0x200b && code <= 0x200f) return true;
  if (code >= 0x202a && code <= 0x202e) return true;
  if (code >= 0x2060 && code <= 0x2069) return true;
  if (code === 0xfeff) return true;
  return false;
}

function isControlChar(code: number): boolean {
  if (code <= 0x1f) return true;
  if (code >= 0x7f && code <= 0x9f) return true;
  return false;
}

function isSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdfff;
}

function parseNumericEntity(raw: string): number | null {
  const value =
    raw.startsWith('x') || raw.startsWith('X')
      ? Number.parseInt(raw.slice(1), 16)
      : Number.parseInt(raw, 10);
  // Reject ASCII (< 0x80) so HTML metacharacters (<, >, quotes) and CR/LF/TAB
  // stay escaped while non-ASCII entities (e.g. Hanzi in cn MDX) decode cleanly.
  if (!Number.isInteger(value) || value < 0x80 || value > 0x10ffff) return null;
  if (isSurrogate(value)) return null;
  if (isControlChar(value)) return null;
  return value;
}

/**
 * Decodes bounded decimal and hexadecimal HTML numeric character entities
 * (`&#23433;`, `&#x5b89;`) to UTF-8 scalar values while rejecting surrogates,
 * out-of-range code points, and null/C0 control characters.
 */
export function decodeHtmlNumericEntities(input: string): string {
  if (!input.includes('&#')) return input;
  return input.replace(NUMERIC_ENTITY_RE, (full, body: string) => {
    const code = parseNumericEntity(body);
    return code === null ? full : String.fromCodePoint(code);
  });
}

/**
 * Removes inline code syntax highlighting markers such as `{:dart}` or `{:bash}`
 * that `fumadocs-core` `structure()` leaks into indexed prose and headings.
 */
export function stripInlineCodeLangMarkers(input: string): string {
  if (!input.includes('{:')) return input;
  return input.replace(INLINE_CODE_LANG_RE, '');
}

/**
 * Strips null bytes, C0/C1 control characters, BiDi overrides/isolates
 * (CVE-2021-42574), and zero-width format characters, replacing unpaired
 * surrogates with a space so downstream code-point iteration stays safe.
 */
export function stripControlAndBidiChars(
  input: string,
  keepNewlines = false
): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const unit = input.charCodeAt(i);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = i + 1 < input.length ? input.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += input.slice(i, i + 2);
        i += 1;
      } else {
        out += ' ';
      }
      continue;
    }
    if (unit >= 0xdc00 && unit <= 0xdfff) {
      out += ' ';
      continue;
    }
    if (isInvisibleOrBidi(unit)) continue;
    if (isControlChar(unit)) {
      if (keepNewlines && isAllowedControl(unit)) {
        out += input.charAt(i);
      } else {
        out += ' ';
      }
      continue;
    }
    out += input.charAt(i);
  }
  return out;
}

/**
 * Caps consecutive Unicode combining marks (`\p{M}`) per base character to
 * prevent zalgo rendering stalls and normalization sorting spikes.
 */
export function capCombiningMarks(input: string, maxMarks = 2): string {
  let out = '';
  let run = 0;
  for (const ch of input) {
    if (COMBINING_MARK_RE.test(ch)) {
      run += 1;
      if (run <= maxMarks) out += ch;
    } else {
      run = 0;
      out += ch;
    }
  }
  return out;
}

function trimTrailingLoneSurrogate(input: string): string {
  if (input.length === 0) return input;
  const last = input.charCodeAt(input.length - 1);
  return last >= 0xd800 && last <= 0xdbff ? input.slice(0, -1) : input;
}

/**
 * Sanitizes a raw user search query: enforces `maxLen` before AND after NFKC
 * normalization (stopping expansion bombs like `U+FDFA`), strips controls,
 * BiDi overrides, and zero-width chars, caps consecutive combining marks, and
 * trims any trailing lone high surrogate left by post-NFKC truncation.
 */
export function sanitizeQuery(
  input: string,
  maxLen: number = MAX_QUERY_LENGTH
): string {
  if (input.length === 0 || maxLen <= 0) return '';
  const preCapped = input.length > maxLen ? input.slice(0, maxLen) : input;
  const cleaned = stripControlAndBidiChars(preCapped, false);
  const combiningCapped = capCombiningMarks(cleaned, 2);
  const folded = combiningCapped.normalize('NFKC');
  const postCapped =
    folded.length > maxLen
      ? trimTrailingLoneSurrogate(folded.slice(0, maxLen))
      : folded;
  return postCapped.replace(/\s+/g, ' ').trim();
}

/** Returns true when a single code point falls inside Unicode Han script. */
export function isHanCodePoint(codePoint: number): boolean {
  if (codePoint >= 0x4e00 && codePoint <= 0x9fff) return true;
  if (codePoint >= 0x3400 && codePoint <= 0x4dbf) return true;
  return HAN_CODE_POINT_RE.test(String.fromCodePoint(codePoint));
}

/** Returns true when a string contains at least one Han ideograph. */
export function containsHan(input: string): boolean {
  return HAN_CODE_POINT_RE.test(input);
}

/**
 * Maps high-frequency Traditional Chinese UI characters to Simplified Chinese
 * equivalents so TW/HK queries match JustUI's Simplified `cn` corpus.
 */
export function foldTraditionalToSimplified(input: string): string {
  let out = '';
  for (const ch of input) {
    out += TRAD_TO_SIMP[ch] ?? ch;
  }
  return out;
}

/**
 * Removes Latin combining diacritics (`U+0300..U+036F`) while leaving Han
 * ideographs and non-Latin scripts untouched.
 */
export function stripLatinDiacritics(input: string): string {
  const nfd = input.normalize('NFD');
  let out = '';
  for (const ch of nfd) {
    const code = ch.codePointAt(0);
    if (code !== undefined && code >= 0x0300 && code <= 0x036f) continue;
    out += ch;
  }
  return out.normalize('NFC');
}

/** Applies curly-quote and dash folding so lockstep tokenizers stay aligned. */
export function normalizePunctuation(input: string): string {
  return input
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"');
}

/** Options controlling `normalizeText()` entity decoding and bounds. */
export interface NormalizeTextOptions {
  readonly decodeEntities?: boolean;
  readonly keepNewlines?: boolean;
  readonly maxLen?: number;
}

/**
 * Normalizes document text or query text consistently. Callers indexing text
 * already passed through `cleanDisplayText()` should pass
 * `{ decodeEntities: false }` to avoid double-decoding. Query callers should
 * use `normalizeQueryText()` (which never decodes entities and bounds NFKC).
 */
export function normalizeText(
  input: string,
  locale: Locale,
  options: NormalizeTextOptions = {}
): string {
  const { decodeEntities = true, keepNewlines = true, maxLen } = options;
  const source = decodeEntities ? decodeHtmlNumericEntities(input) : input;
  const stripped = stripInlineCodeLangMarkers(source);
  const clean = capCombiningMarks(
    stripControlAndBidiChars(stripped, keepNewlines),
    2
  );
  const compatRaw = normalizePunctuation(clean.normalize('NFKC'));
  const compat =
    maxLen !== undefined && compatRaw.length > maxLen
      ? trimTrailingLoneSurrogate(compatRaw.slice(0, maxLen))
      : compatRaw;
  const scriptFolded =
    locale === 'cn' ? foldTraditionalToSimplified(compat) : compat;
  return stripLatinDiacritics(scriptFolded).toLowerCase();
}

/**
 * Normalizes an untrusted user query without decoding HTML entities or
 * keeping newlines, enforcing `maxLen` after NFKC expansion.
 */
export function normalizeQueryText(
  input: string,
  locale: Locale,
  maxLen: number = MAX_QUERY_LENGTH
): string {
  const preCapped = input.length > maxLen ? input.slice(0, maxLen) : input;
  return normalizeText(preCapped, locale, {
    decodeEntities: false,
    keepNewlines: false,
    maxLen,
  });
}

/**
 * Produces clean display text for returned search snippets without stripping
 * Markdown table pipes or original casing. Decodes only non-ASCII entities.
 */
export function cleanDisplayText(input: string): string {
  const decoded = decodeHtmlNumericEntities(input);
  const stripped = stripInlineCodeLangMarkers(decoded);
  return capCombiningMarks(stripControlAndBidiChars(stripped, true), 2);
}
