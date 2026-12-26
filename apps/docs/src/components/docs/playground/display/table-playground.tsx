'use client';

// Client leaf: manages playground configuration state for JustTable.
import { useState } from 'react';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  NumberField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';
import {
  TABLE_ROWS,
  TableFallback,
  type TableConfig,
  type TableVariant,
} from './table-fallback';

const VARIANTS: readonly TableVariant[] = ['default_', 'striped', 'minimal'];

const INITIAL: TableConfig = {
  variant: 'minimal',
  count: 2,
  selectable: false,
  sortable: false,
  stickyHeader: false,
};

function tableDartCode(
  config: TableConfig,
  columns: readonly [string, string]
): string {
  const imports = [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/table/just_table.dart';",
  ];
  if (config.variant !== 'default_') {
    imports.push(
      "import 'package:your_app/widgets/table/just_table_variants.dart';"
    );
  }
  const args: string[] = [];
  if (config.variant !== 'default_')
    args.push(`    variant: .${config.variant},`);
  if (!config.stickyHeader) args.push('    stickyHeader: false,');
  if (config.selectable) {
    args.push('    selectable: true,');
    args.push('    onSelectionChanged: (Set<int> selected) {},');
  }
  if (config.sortable) {
    args.push('    sortColumnIndex: 0,');
    args.push('    onSort: (int column) {},');
  }
  const sortProp = config.sortable ? '\n        sortable: true,' : '';
  const rows = TABLE_ROWS.slice(0, config.count)
    .map(
      (row) => `      <String>[${dartString(row[0])}, ${dartString(row[1])}],`
    )
    .join('\n');
  return [
    ...imports,
    '',
    'Widget buildTable() {',
    '  return JustTable<List<String>>(',
    ...args,
    '    rowHeight: 34,',
    '    columns: <JustTableColumn<List<String>>>[',
    '      JustTableColumn<List<String>>(',
    `        header: ${dartString(columns[0])},`,
    `        width: 96,${sortProp}`,
    '        cell: (List<String> row) => Text(row[0]),',
    '      ),',
    '      JustTableColumn<List<String>>(',
    `        header: ${dartString(columns[1])},`,
    `        width: 168,${sortProp}`,
    '        cell: (List<String> row) => Text(row[1]),',
    '      ),',
    '    ],',
    '    rows: const <List<String>>[',
    rows,
    '    ],',
    '  );',
    '}',
  ].join('\n');
}

export function TablePlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<TableConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const kit = getKitDictionary(lang);
  const columns: readonly [string, string] = [kit.part, kit.folder];
  const update = (patch: Partial<TableConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));

  return (
    <PlaygroundShell
      scene="table"
      lang={lang}
      layout="wide"
      containScroll={config.stickyHeader}
      props={{ ...config }}
      code={tableDartCode(config, columns)}
      onReset={() => setConfig(INITIAL)}
      preview={
        <TableFallback
          config={config}
          columns={columns}
          selectAllLabel={t.selectAll}
        />
      }
      controls={
        <>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.variant}
              options={VARIANTS}
              value={config.variant}
              onChange={(variant) => update({ variant })}
              renderOption={(option) =>
                option === 'default_' ? 'default' : option
              }
            />
            <NumberField
              label={t.count}
              value={config.count}
              min={1}
              max={5}
              onChange={(count) => update({ count })}
            />
          </ControlGroup>
          <ControlGroup label={t.behavior}>
            <BooleanField
              label={t.selectable}
              checked={config.selectable}
              onChange={(selectable) => update({ selectable })}
            />
            <BooleanField
              label={t.sortable}
              checked={config.sortable}
              onChange={(sortable) => update({ sortable })}
            />
            <BooleanField
              label={t.stickyHeader}
              checked={config.stickyHeader}
              onChange={(stickyHeader) => update({ stickyHeader })}
            />
          </ControlGroup>
        </>
      }
    />
  );
}
