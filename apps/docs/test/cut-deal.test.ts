import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CUT_DEAL_SIZE,
  CUT_PHONE_SIZE,
  CUT_POOL,
  LAST_CUT_STORAGE_KEY,
} from '@/lib/constants/cut-deal';
import {
  initialCutDeal,
  isCutPartSlug,
  nextCutDeal,
  readLastCut,
  writeLastCut,
} from '@/lib/helpers/cut-deal';
import {
  getCutDartLines,
  getCutDartPath,
  tokenizeDartLine,
} from '@/lib/helpers/dart-highlight';
import { PART_SLUGS } from '@/lib/constants/parts';

const HERO_PARTS = [
  'button',
  'switch',
  'checkbox',
  'input',
  'slider',
  'badge',
  'tabs',
  'toast',
] as const;

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('cut-deal pool and dealing', () => {
  it('contains 7 valid registry slugs with zero overlap with Hero parts', () => {
    expect(CUT_POOL).toHaveLength(7);
    for (const slug of CUT_POOL) {
      expect(PART_SLUGS).toContain(slug);
      expect(HERO_PARTS).not.toContain(slug);
      expect(isCutPartSlug(slug)).toBe(true);
    }
    expect(isCutPartSlug('button')).toBe(false);
    expect(isCutPartSlug(null)).toBe(false);
  });

  it('returns a deterministic initialCutDeal without randomness', () => {
    const first = initialCutDeal();
    const second = initialCutDeal();
    expect(first).toEqual(second);
    expect(first.deal).toHaveLength(CUT_DEAL_SIZE);
    expect(first.deal).toEqual(CUT_POOL.slice(0, CUT_DEAL_SIZE));
    expect(first.target).toBe('radio-group');
  });

  it('deals 6 unique parts and avoids the previous target in nextCutDeal', () => {
    for (const avoid of CUT_POOL) {
      const next = nextCutDeal(avoid, () => 0);
      expect(next.deal).toHaveLength(CUT_DEAL_SIZE);
      expect(new Set(next.deal).size).toBe(CUT_DEAL_SIZE);
      expect(next.deal.slice(0, CUT_PHONE_SIZE)).toContain(next.target);
      expect(next.target).not.toBe(avoid);
    }
  });

  it('clamps invalid random values cleanly inside nextCutDeal', () => {
    const deal = nextCutDeal(null, () => Number.NaN);
    expect(deal.deal).toHaveLength(CUT_DEAL_SIZE);
    expect(deal.deal.slice(0, CUT_PHONE_SIZE)).toContain(deal.target);
  });

  it('validates localStorage entries with zod and handles blocked storage safely', () => {
    expect(readLastCut()).toBeNull();
    window.localStorage.setItem(LAST_CUT_STORAGE_KEY, 'not-in-pool');
    expect(readLastCut()).toBeNull();
    window.localStorage.setItem(LAST_CUT_STORAGE_KEY, 'button');
    expect(readLastCut()).toBeNull();

    writeLastCut('tooltip');
    expect(readLastCut()).toBe('tooltip');

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readLastCut()).toBeNull();
    expect(() => writeLastCut('select')).not.toThrow();
  });
});

describe('dart-highlight paths and snippets', () => {
  it('uses CLI partDir/partMainFile paths (fixing handoff DIRS drift)', () => {
    expect(getCutDartPath('avatar-group')).toBe(
      'lib/widgets/avatar-group/just_avatar_group.dart'
    );
    expect(getCutDartPath('radio-group')).toBe(
      'lib/widgets/radio-group/just_radio_group.dart'
    );
    const avatarImport = getCutDartLines('avatar-group')[0];
    expect(avatarImport).toBe(
      "import 'package:my_app/widgets/avatar-group/just_avatar_group.dart';"
    );
  });

  it('provides verified Dart usage snippets and complete imports for all 7 CUT_POOL parts', () => {
    for (const slug of CUT_POOL) {
      const lines = getCutDartLines(slug);
      const blankIndex = lines.indexOf('');
      expect(blankIndex).toBeGreaterThanOrEqual(1);
      for (const importLine of lines.slice(0, blankIndex)) {
        expect(importLine).toMatch(
          /^import 'package:my_app\/widgets\/.+\.dart';$/
        );
      }
      expect(lines.length).toBeGreaterThan(4);
    }
    expect(getCutDartLines('avatar-group')).toContain(
      "import 'package:my_app/widgets/avatar/just_avatar.dart';"
    );
    const radioSnippet = getCutDartLines('radio-group').join('\n');
    expect(radioSnippet).toContain("const Text('Email')");
    expect(radioSnippet).toContain("const Text('Push')");
  });
});

describe('tokenizeDartLine', () => {
  it('tokenizes Dart syntax roles matching DART_TOKS', () => {
    expect(tokenizeDartLine('')).toEqual([{ text: ' ', kind: 'plain' }]);

    expect(
      tokenizeDartLine(
        "import 'package:my_app/widgets/toggle/just_toggle.dart';"
      )
    ).toEqual([
      { text: 'import', kind: 'error' },
      { text: ' ', kind: 'plain' },
      {
        text: "'package:my_app/widgets/toggle/just_toggle.dart'",
        kind: 'success',
      },
      { text: ';', kind: 'plain' },
    ]);

    expect(tokenizeDartLine("  child: const Text('Bold'),")).toEqual([
      { text: '  ', kind: 'plain' },
      { text: 'child', kind: 'secondary' },
      { text: ': ', kind: 'plain' },
      { text: 'const', kind: 'error' },
      { text: ' ', kind: 'plain' },
      { text: 'Text', kind: 'warning' },
      { text: '(', kind: 'plain' },
      { text: "'Bold'", kind: 'success' },
      { text: '),', kind: 'plain' },
    ]);

    expect(
      tokenizeDartLine('JustProgress(value: 0.6, showLabel: true)')
    ).toEqual([
      { text: 'JustProgress', kind: 'warning' },
      { text: '(', kind: 'plain' },
      { text: 'value', kind: 'secondary' },
      { text: ': 0.6, ', kind: 'plain' },
      { text: 'showLabel', kind: 'secondary' },
      { text: ': ', kind: 'plain' },
      { text: 'true', kind: 'error' },
      { text: ')', kind: 'plain' },
    ]);

    expect(tokenizeDartLine('const msg = "import const";')).toEqual([
      { text: 'const', kind: 'error' },
      { text: ' msg = ', kind: 'plain' },
      { text: '"import const"', kind: 'success' },
      { text: ';', kind: 'plain' },
    ]);

    expect(tokenizeDartLine("const esc = 'it\\'s ok';")).toEqual([
      { text: 'const', kind: 'error' },
      { text: ' esc = ', kind: 'plain' },
      { text: "'it\\'s ok'", kind: 'success' },
      { text: ';', kind: 'plain' },
    ]);
  });
});
