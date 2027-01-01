'use client';

// Client leaf: switches between semantic roles and preset parts and filters tokens.
import { useState } from 'react';
import {
  buildPartGroups,
  buildRoleGroups,
  type ColorLabels,
  type CopyCfg,
  type PresetKey,
} from '@/components/docs/tokens/color-role-parts';
import {
  ColorRoleControls,
  type ColorTab,
} from '@/components/docs/tokens/color-role-controls';
import {
  TokenCards,
  TokenTable,
} from '@/components/docs/tokens/color-role-views';
import { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';
import type { Locale } from '@/lib/types';

interface ColorRoleTableProps {
  labels?: ColorLabels;
  lang?: Locale;
}

/** Shows generated Ink and Paper semantic roles and preset parts with search and copy. */
export function ColorRoleTable({ labels, lang = 'en' }: ColorRoleTableProps) {
  const [tab, setTab] = useState<ColorTab>('semantic');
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
    ? buildRoleGroups(c.groups, query, active.noRule, c.pairedWith)
    : buildPartGroups(preset, query);
  const presetName = preset === 'default' ? d.defaultPreset : d.neoPreset;
  const meta = {
    region: isSem ? active.contrast : c.partsTab,
    caption: isSem ? active.contrast : `${c.partsTab} - ${presetName}`,
    cols: [isSem ? active.role : c.part, active.light, active.dark] as const,
  };
  return (
    <div className="not-prose my-6 space-y-4">
      <ColorRoleControls
        tab={tab}
        setTab={setTab}
        preset={preset}
        setPreset={setPreset}
        query={query}
        setQuery={setQuery}
        d={d}
      />
      <p className="text-secondary text-sm">
        {isSem ? c.semanticHelp : c.partsHelp}
      </p>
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
