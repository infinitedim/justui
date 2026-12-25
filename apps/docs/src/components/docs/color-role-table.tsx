'use client';

// Client leaf: switches between semantic roles and preset parts and filters tokens.
import { useState } from 'react';
import { Search } from 'lucide-react';
import { ChoiceField } from '@/components/docs/playground/choice-fields';
import {
  buildPartGroups,
  buildRoleGroups,
  TokenChip,
  TokenValue,
  type ColorLabels,
  type CopyCfg,
  type PresetKey,
  type TokenGroup,
} from '@/components/docs/tokens/color-role-parts';
import { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';
import type { Locale } from '@/lib/types';

const TABS = ['semantic', 'parts'] as const;
const PRESETS = ['default', 'neobrutalism'] as const;
const MODES = ['light', 'dark'] as const;
const GROUP_CLS =
  'text-secondary text-xs font-semibold tracking-wider uppercase';
const DART_CLS = 'border-border-subtle border px-2 py-0.5 text-xs';

interface ColorRoleTableProps {
  labels?: ColorLabels;
  lang?: Locale;
}

/** Shows generated Ink and Paper semantic roles and preset parts with search and copy. */
export function ColorRoleTable({ labels, lang = 'en' }: ColorRoleTableProps) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('semantic');
  const [preset, setPreset] = useState<PresetKey>('default');
  const [query, setQuery] = useState('');
  const d = tokenDocsTranslations[lang];
  const c = d.colors;
  const active = labels ?? {
    role: c.role,
    light: c.light,
    dark: c.dark,
    contrast: c.contrast,
    noRule: c.noRule,
  };
  const copy: CopyCfg = {
    copyRole: d.copyRole,
    copyHex: d.copyHex,
    copyDart: d.copyDart,
    copied: d.copied,
    copyFailed: d.copyFailed,
  };
  const isSem = tab === 'semantic';
  const groups = isSem
    ? buildRoleGroups(c.groups, query, active.noRule)
    : buildPartGroups(preset, query);
  const presetName = preset === 'default' ? d.defaultPreset : d.neoPreset;
  const meta = {
    region: isSem ? active.contrast : c.partsTab,
    caption: isSem ? active.contrast : `${c.partsTab} - ${presetName}`,
    cols: [isSem ? active.role : c.part, active.light, active.dark] as const,
  };
  return (
    <div className="not-prose my-6 space-y-4">
      <Controls
        tab={tab}
        setTab={setTab}
        preset={preset}
        setPreset={setPreset}
        query={query}
        setQuery={setQuery}
        d={d}
      />
      {groups.length === 0 ? (
        <p className="bg-sunken border-border-subtle text-secondary rounded-(--just-radius-md) border px-4 py-6 text-center text-sm">
          {c.noMatches}
        </p>
      ) : (
        <>
          <TokenTable groups={groups} meta={meta} copy={copy} />
          <TokenCards groups={groups} meta={meta} copy={copy} />
        </>
      )}
    </div>
  );
}

interface ControlsProps {
  tab: (typeof TABS)[number];
  setTab: (v: (typeof TABS)[number]) => void;
  preset: PresetKey;
  setPreset: (v: PresetKey) => void;
  query: string;
  setQuery: (v: string) => void;
  d: (typeof tokenDocsTranslations)[Locale];
}

function Controls({
  tab,
  setTab,
  preset,
  setPreset,
  query,
  setQuery,
  d,
}: ControlsProps) {
  const c = d.colors;
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ChoiceField
          label={`${c.semanticTab} / ${c.partsTab}`}
          hideLabel
          options={TABS}
          value={tab}
          onChange={setTab}
          className="sm:w-72"
          renderOption={(o) => (o === 'semantic' ? c.semanticTab : c.partsTab)}
        />
        <div className="relative min-w-0 sm:w-64">
          <Search
            size={15}
            aria-hidden="true"
            className="text-tertiary pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={c.filterPlaceholder}
            aria-label={c.filterLabel}
            className="bg-card border-border-control text-foreground placeholder:text-tertiary min-h-11 w-full rounded-(--just-radius-md) border py-2 pr-3 pl-9 text-sm"
          />
        </div>
      </div>
      {tab === 'parts' ? (
        <ChoiceField
          label={d.preset}
          options={PRESETS}
          value={preset}
          onChange={setPreset}
          className="sm:w-72"
          renderOption={(o) =>
            o === 'default' ? d.defaultPreset : d.neoPreset
          }
        />
      ) : null}
    </div>
  );
}

interface TableViewProps {
  groups: Array<TokenGroup>;
  meta: {
    region: string;
    caption: string;
    cols: readonly [string, string, string];
  };
  copy: CopyCfg;
}

function TokenTable({ groups, meta, copy }: TableViewProps) {
  return (
    <div
      role="region"
      aria-label={meta.region}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard users must be able to scroll the table on narrow screens.
      tabIndex={0}
      className="border-border-subtle overflow-x-auto rounded-(--just-radius-md) border max-sm:hidden"
    >
      <table className="bg-card w-full border-collapse text-sm">
        <caption className="sr-only">{meta.caption}</caption>
        <thead className="bg-sunken sticky top-0 z-10">
          <tr className="border-border-subtle border-b">
            {meta.cols.map((col) => (
              <th
                key={col}
                scope="col"
                className="px-3 py-2 text-left font-medium"
              >
                {col}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-left font-medium">
              <span className="sr-only">{copy.copyDart}</span>
            </th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.id}>
            {g.label ? (
              <tr className="bg-sunken border-border-subtle border-b">
                <td colSpan={4} className={`${GROUP_CLS} px-3 py-1.5`}>
                  {g.label}
                </td>
              </tr>
            ) : null}
            {g.entries.map((e) => (
              <tr
                key={e.id}
                className="border-border-subtle border-b last:border-b-0"
              >
                <th
                  scope="row"
                  className="px-3 py-2 text-left font-normal whitespace-nowrap"
                >
                  <TokenChip
                    value={e.id}
                    text={e.id}
                    label={copy.copyRole}
                    copy={copy}
                  />
                </th>
                {MODES.map((m) => (
                  <td key={m} className="px-3 py-2">
                    <TokenValue
                      color={e[m]}
                      meta={m === 'light' ? e.lightMeta : e.darkMeta}
                      copy={copy}
                    />
                  </td>
                ))}
                <td className="px-3 py-2 text-right">
                  <TokenChip
                    value={e.dart}
                    text="Dart"
                    label={copy.copyDart}
                    copy={copy}
                    cls={DART_CLS}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

function TokenCards({ groups, meta, copy }: TableViewProps) {
  return (
    <div className="space-y-4 sm:hidden">
      {groups.map((g) => (
        <section key={g.id} aria-label={g.label}>
          {g.label ? <h3 className={`${GROUP_CLS} mb-2`}>{g.label}</h3> : null}
          <ul className="space-y-2">
            {g.entries.map((e) => (
              <li
                key={e.id}
                className="bg-card border-border-subtle rounded-(--just-radius-md) border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <TokenChip
                    value={e.id}
                    text={e.id}
                    label={copy.copyRole}
                    copy={copy}
                    cls="text-sm"
                  />
                  <TokenChip
                    value={e.dart}
                    text="Dart"
                    label={copy.copyDart}
                    copy={copy}
                    cls={DART_CLS}
                  />
                </div>
                <div className="mt-2 space-y-1.5 text-xs">
                  {MODES.map((m, i) => (
                    <div
                      key={m}
                      className="flex items-start justify-between gap-2"
                    >
                      <span className="text-tertiary pt-0.5">
                        {meta.cols[i + 1]}
                      </span>
                      <TokenValue
                        color={e[m]}
                        meta={m === 'light' ? e.lightMeta : e.darkMeta}
                        copy={copy}
                      />
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
