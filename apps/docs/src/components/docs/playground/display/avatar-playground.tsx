'use client';

// Client leaf: tracks avatar configuration for the live preview and Dart output.
import { useState } from 'react';
import {
  ChoiceField,
  ControlGroup,
  SelectField,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { KitAvatar } from '@/components/runner-kit/kit-display';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { cn } from '@/lib/helpers/cn';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';

const SIZES = ['xs', 'sm', 'md', 'lg', 'xl', 'xxl'] as const;
const SHAPES = ['circle', 'rounded'] as const;
const STATUSES = ['none', 'online', 'offline', 'away', 'busy'] as const;

type AvatarSize = (typeof SIZES)[number];
type AvatarShape = (typeof SHAPES)[number];
type AvatarStatus = (typeof STATUSES)[number];

interface AvatarConfig {
  initials: string;
  size: AvatarSize;
  shape: AvatarShape;
  status: AvatarStatus;
}

const INITIAL: AvatarConfig = {
  initials: 'JU',
  size: 'md',
  shape: 'circle',
  status: 'none',
};

const AVATAR_SIZE_CLASS = {
  xs: 'size-6 text-[10px]',
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-12 text-base',
  xl: 'size-16 text-xl',
  xxl: 'size-24 text-[28px]',
} as const satisfies Record<AvatarSize, string>;

const DOT_SIZE_CLASS = {
  xs: 'size-1.5',
  sm: 'size-2',
  md: 'size-2.5',
  lg: 'size-3',
  xl: 'size-3.5',
  xxl: 'size-4.5',
} as const satisfies Record<AvatarSize, string>;

function extractInitials(raw: string): string {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  const first = parts[0] ?? '';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const last = parts[parts.length - 1] ?? '';
  return `${first[0] ?? ''}${last[0] ?? ''}`.toUpperCase();
}

function avatarNameArg(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.includes(' ')) return trimmed;
  return trimmed.slice(0, 2).split('').join(' ');
}

function avatarDartCode(config: AvatarConfig): string {
  const label = extractInitials(config.initials);
  const lines = [
    `  name: ${dartString(avatarNameArg(config.initials))},`,
    `  semanticLabel: ${dartString(label)},`,
  ];
  if (config.size !== 'md') lines.push(`  size: .${config.size},`);
  if (config.shape !== 'circle') lines.push(`  shape: .${config.shape},`);
  if (config.status !== 'none') lines.push(`  statusDot: .${config.status},`);
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/avatar/just_avatar.dart';",
    '',
    'JustAvatar(',
    ...lines,
    ')',
  ].join('\n');
}

function PresenceDot({
  status,
  size,
}: {
  status: Exclude<AvatarStatus, 'none'>;
  size: AvatarSize;
}) {
  return (
    <span
      role="img"
      aria-label={status}
      className={cn(
        'border-ip-surface bg-ip-surface absolute right-0 bottom-0 flex items-center justify-center rounded-full border',
        DOT_SIZE_CLASS[size]
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-full rounded-full',
          status === 'online' && 'bg-ip-inverse',
          status === 'offline' &&
            'border-ip-border-control bg-ip-surface border',
          status === 'away' &&
            'border-ip-border-control border bg-[linear-gradient(to_bottom,var(--just-surface)_50%,var(--just-inverse)_50%)]',
          status === 'busy' &&
            'bg-ip-inverse after:bg-ip-surface relative after:absolute after:inset-x-[22%] after:top-1/2 after:h-px after:-translate-y-1/2'
        )}
      />
    </span>
  );
}

export function AvatarPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<AvatarConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const update = (patch: Partial<AvatarConfig>) =>
    setConfig((old) => ({ ...old, ...patch }));

  return (
    <PlaygroundShell
      scene="avatar"
      lang={lang}
      layout="compact"
      props={{ ...config }}
      onReset={() => setConfig(INITIAL)}
      code={avatarDartCode(config)}
      preview={
        <div className="relative inline-flex">
          <KitAvatar
            initials={extractInitials(config.initials)}
            className={cn(
              AVATAR_SIZE_CLASS[config.size],
              config.shape === 'rounded' && 'rounded-(--just-radius-xl)'
            )}
          />
          {config.status !== 'none' ? (
            <PresenceDot status={config.status} size={config.size} />
          ) : null}
        </div>
      }
      controls={
        <>
          <ControlGroup label={t.content}>
            <TextField
              label={t.initials}
              value={config.initials}
              hint={t.textHint}
              onChange={(initials) => update({ initials })}
            />
            <SelectField
              label={t.status}
              options={STATUSES}
              value={config.status}
              onChange={(status) => update({ status })}
            />
          </ControlGroup>
          <ControlGroup label={t.appearance}>
            <SelectField
              label={t.size}
              options={SIZES}
              value={config.size}
              onChange={(size) => update({ size })}
            />
            <ChoiceField
              label={t.shape}
              options={SHAPES}
              value={config.shape}
              onChange={(shape) => update({ shape })}
            />
          </ControlGroup>
        </>
      }
    />
  );
}
