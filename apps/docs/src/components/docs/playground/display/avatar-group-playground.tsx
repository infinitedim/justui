'use client';

// Client leaf: tracks avatar group count, max visible, and size props.
import { useState } from 'react';
import {
  ChoiceField,
  ControlGroup,
  NumberField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { KitAvatarGroup } from '@/components/runner-kit/kit-display';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import type { Locale } from '@/lib/types';

const SIZES = ['xs', 'sm', 'md', 'lg'] as const;
type GroupSize = (typeof SIZES)[number];

const SAMPLE_INITIALS = ['JU', 'MA', 'AL', 'SK', 'DR', 'EN'] as const;

interface AvatarGroupConfig {
  count: number;
  maxVisible: number;
  size: GroupSize;
}

const INITIAL: AvatarGroupConfig = {
  count: 4,
  maxVisible: 3,
  size: 'md',
};

const GROUP_SIZE_CLASS = {
  xs: '[&>span>span]:size-6 [&>span>span]:text-[10px]',
  sm: '[&>span>span]:size-8 [&>span>span]:text-xs',
  md: '[&>span>span]:size-10 [&>span>span]:text-sm',
  lg: '[&>span>span]:size-12 [&>span>span]:text-base',
} as const satisfies Record<GroupSize, string>;

function avatarGroupDartCode(config: AvatarGroupConfig): string {
  const avatarLines = SAMPLE_INITIALS.slice(0, config.count).map(
    (item) => `    JustAvatar(name: '${item[0] ?? ''} ${item[1] ?? ''}'),`
  );
  const lines = ['JustAvatarGroup('];
  if (config.maxVisible !== 3)
    lines.push(`  maxDisplay: ${config.maxVisible},`);
  if (config.size !== 'md') lines.push(`  size: .${config.size},`);
  lines.push('  avatars: const <JustAvatar>[', ...avatarLines, '  ],', ')');
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/avatar/just_avatar.dart';",
    "import 'package:your_app/widgets/avatar-group/just_avatar_group.dart';",
    '',
    ...lines,
  ].join('\n');
}

export function AvatarGroupPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<AvatarGroupConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const update = (patch: Partial<AvatarGroupConfig>) =>
    setConfig((old) => ({ ...old, ...patch }));

  const visible = SAMPLE_INITIALS.slice(
    0,
    Math.min(config.count, config.maxVisible)
  );
  const remaining = Math.max(0, config.count - config.maxVisible);
  const displayed =
    remaining > 0 ? [...visible, `+${remaining}`] : [...visible];

  return (
    <PlaygroundShell
      scene="avatar-group"
      lang={lang}
      layout="compact"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      code={avatarGroupDartCode(config)}
      preview={
        <KitAvatarGroup
          initials={displayed}
          className={cn(GROUP_SIZE_CLASS[config.size])}
        />
      }
      controls={
        <>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.size}
              options={SIZES}
              value={config.size}
              onChange={(size) => update({ size })}
            />
          </ControlGroup>
          <ControlGroup label={t.content}>
            <NumberField
              label={t.count}
              value={config.count}
              min={2}
              max={6}
              onChange={(count) => update({ count })}
            />
            <NumberField
              label={t.maxVisible}
              value={config.maxVisible}
              min={1}
              max={5}
              onChange={(maxVisible) => update({ maxVisible })}
            />
          </ControlGroup>
        </>
      }
    />
  );
}
