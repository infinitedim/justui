import { htmlLang } from '@/lib/helpers/i18n';
import type { Locale } from '@/lib/types';
import { containsHan } from '@/lib/search/normalize';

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
  if (
    token.length < 6 ||
    ID_STEM_STOP_LIST.has(token) ||
    isNoTypoToken(token)
  ) {
    return null;
  }
  const afterPrefix = stripIdPrefix(token);
  if (afterPrefix !== null && !ID_STEM_STOP_LIST.has(afterPrefix)) {
    return stripIdSuffix(afterPrefix) ?? afterPrefix;
  }
  const afterSuffix = stripIdSuffix(token);
  return afterSuffix !== null && !ID_STEM_STOP_LIST.has(afterSuffix)
    ? afterSuffix
    : null;
}
