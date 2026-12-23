import { roles } from '@/lib/tokens.generated';

/**
 * Shiki themes for docs code blocks, reading Ink and Paper roles
 * from `tokens.generated.ts` so fenced code (Shiki) and the playground
 * (`CodeLines`) share the same contrast-verified palette on `sunken`.
 */
type Mode = 'light' | 'dark';

interface TokenRule {
  scope: string[];
  settings: {
    foreground: string;
    fontStyle?: string;
  };
}

interface JustuiShikiTheme {
  name: string;
  type: Mode;
  colors: {
    'editor.foreground': string;
    'editor.background': string;
  };
  settings: TokenRule[];
  tokenColors: TokenRule[];
}

function build(mode: Mode): JustuiShikiTheme {
  const r = roles[mode];
  const tokenRules: TokenRule[] = [
    {
      scope: [
        'punctuation',
        'punctuation.separator',
        'punctuation.terminator',
        'meta.brace',
      ],
      settings: { foreground: r.textSecondary },
    },
    {
      scope: ['comment', 'punctuation.definition.comment'],
      settings: { foreground: r.textTertiary, fontStyle: 'italic' },
    },
    {
      scope: ['string', 'string.quoted', 'punctuation.definition.string'],
      settings: { foreground: r.success },
    },
    {
      scope: [
        'constant.numeric',
        'constant.language',
        'constant.character',
        'constant.other.option',
      ],
      settings: { foreground: r.warning },
    },
    {
      scope: [
        'keyword',
        'keyword.control',
        'keyword.declaration',
        'storage',
        'storage.type',
        'storage.modifier',
      ],
      settings: { foreground: r.error, fontStyle: 'bold' },
    },
    {
      scope: [
        'entity.name.command',
        'entity.name.function',
        'support.function',
      ],
      settings: { foreground: r.error },
    },
    {
      scope: [
        'support.class',
        'support.type',
        'entity.name.type',
        'entity.name.class',
        'entity.other.inherited-class',
        'entity.name.tag.yaml',
      ],
      settings: { foreground: r.warning },
    },
  ];

  return {
    name: `justui-${mode}`,
    type: mode,
    colors: {
      'editor.foreground': r.textPrimary,
      'editor.background': r.sunken,
    },
    settings: tokenRules,
    tokenColors: tokenRules,
  };
}

/** Ink and Paper Shiki theme for light mode. */
export const justuiLight: JustuiShikiTheme = build('light');

/** Ink and Paper Shiki theme for dark mode. */
export const justuiDark: JustuiShikiTheme = build('dark');
