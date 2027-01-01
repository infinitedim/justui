'use client';

// Client leaf: controls the token tab, preset, and search query.
import { Search } from 'lucide-react';
import { ChoiceField } from '@/components/docs/playground/choice-fields';
import type { PresetKey } from '@/components/docs/tokens/color-role-parts';
import type { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';
import type { Locale } from '@/lib/types';

export type ColorTab = 'semantic' | 'parts';
const TABS = ['semantic', 'parts'] as const;
const PRESETS = ['default', 'neobrutalism'] as const;

interface ControlsProps {
  tab: (typeof TABS)[number];
  setTab: (v: (typeof TABS)[number]) => void;
  preset: PresetKey;
  setPreset: (v: PresetKey) => void;
  query: string;
  setQuery: (v: string) => void;
  d: (typeof tokenDocsTranslations)[Locale];
}

export function ColorRoleControls({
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
