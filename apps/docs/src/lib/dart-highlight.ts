import type { CutPartSlug } from '@/lib/cut-deal';
import { partDir, partMainFile } from '@/lib/parts';

export type DartTokenKind =
  'plain' | 'success' | 'error' | 'warning' | 'secondary';

export interface DartToken {
  readonly text: string;
  readonly kind: DartTokenKind;
}

const TOKEN_PATTERN =
  /('(?:\\.|[^'\\])*'?|"(?:\\.|[^"\\])*"?)|\b(import|const|final|var|true|false|null)\b|\b(Just\w+|Text|String)\b|\b(\w+)(?=:\s)/g;

/**
 * Extra dependency imports needed by a snippet when its main component file
 * does not re-export a helper class it instantiates.
 */
const CUT_EXTRA_IMPORTS: Partial<Record<CutPartSlug, readonly string[]>> = {
  'avatar-group': ['avatar'],
};

/**
 * Usage snippets verified against `packages/core/lib/src/components/`
 * constructors (`just_radio_group.dart`, `just_select.dart`, `just_progress.dart`,
 * `just_avatar_group.dart`, `just_toggle.dart`, `just_tooltip.dart`,
 * `just_breadcrumb.dart`).
 */
const CUT_USAGE_SNIPPETS: Record<CutPartSlug, readonly string[]> = {
  'radio-group': [
    'JustRadioGroup<String>(',
    '  value: _channel,',
    '  options: const [',
    "    JustRadioOption(value: 'email', label: const Text('Email')),",
    "    JustRadioOption(value: 'push', label: const Text('Push')),",
    '  ],',
    '  onChanged: (v) => setState(() => _channel = v),',
    ')',
  ],
  select: [
    'JustSelect<String>(',
    '  value: _digest,',
    '  options: const [',
    "    JustSelectOption(value: 'daily', label: 'Daily'),",
    "    JustSelectOption(value: 'weekly', label: 'Weekly'),",
    '  ],',
    '  onChanged: (v) => setState(() => _digest = v),',
    ')',
  ],
  progress: ['JustProgress(', '  value: 0.6,', '  showLabel: true,', ')'],
  'avatar-group': [
    'JustAvatarGroup(',
    '  avatars: [',
    "    JustAvatar(name: 'Ana Putri'),",
    "    JustAvatar(name: 'Bima Sakti'),",
    "    JustAvatar(name: 'Citra Lestari'),",
    "    JustAvatar(name: 'Dewi Anggraini'),",
    '  ],',
    ')',
  ],
  toggle: [
    'JustToggle(',
    '  selected: _bold,',
    '  onPressed: () => setState(() => _bold = !_bold),',
    "  child: const Text('Bold'),",
    ')',
  ],
  tooltip: [
    'JustTooltip(',
    "  message: 'Copy command',",
    '  child: copyButton,',
    ')',
  ],
  breadcrumb: [
    'JustBreadcrumb(',
    '  items: [',
    "    JustBreadcrumbItem(label: 'Docs', onTap: _openDocs),",
    "    JustBreadcrumbItem(label: 'Widgets', onTap: _openWidgets),",
    "    JustBreadcrumbItem(label: 'Button'),",
    '  ],',
    ')',
  ],
};

/**
 * Relative CLI target path (`lib/widgets/<slug>/just_<slug>.dart`), derived
 * from `partDir` and `partMainFile` (matching `packages/cli/src/registry.rs`).
 */
export function getCutDartPath(slug: CutPartSlug): string {
  return `${partDir(slug)}/${partMainFile(slug)}`;
}

function packageImportLine(slug: string): string {
  const pkgSubpath = `${partDir(slug)}/${partMainFile(slug)}`.replace(
    /^lib\//,
    ''
  );
  return `import 'package:my_app/${pkgSubpath}';`;
}

/**
 * Full Dart lines shown in the CutSequence code panel, starting with the
 * `package:my_app/` import(s) built from the CLI's default target directory.
 */
export function getCutDartLines(slug: CutPartSlug): readonly string[] {
  const extra = CUT_EXTRA_IMPORTS[slug] ?? [];
  const imports = [slug, ...extra].map(packageImportLine);
  return [...imports, '', ...CUT_USAGE_SNIPPETS[slug]];
}

/**
 * Tokenizes a single Dart line into `DART_TOKS` syntax categories for the
 * CutSequence code panel. Empty lines produce a single space token so row height
 * stays consistent.
 */
export function tokenizeDartLine(line: string): readonly DartToken[] {
  if (!line) return [{ text: ' ', kind: 'plain' }];
  const tokens: Array<DartToken> = [];
  let cursor = 0;

  for (const match of line.matchAll(TOKEN_PATTERN)) {
    const start = match.index;
    if (start > cursor) {
      tokens.push({ text: line.slice(cursor, start), kind: 'plain' });
    }
    const text = match[0];
    const kind: DartTokenKind = match[1]
      ? 'success'
      : match[2]
        ? 'error'
        : match[3]
          ? 'warning'
          : 'secondary';
    tokens.push({ text, kind });
    cursor = start + text.length;
  }

  if (cursor < line.length) {
    tokens.push({ text: line.slice(cursor), kind: 'plain' });
  }
  return tokens;
}
