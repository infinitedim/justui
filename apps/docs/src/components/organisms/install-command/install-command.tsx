'use client';

// Client leaf: the OS tab is shared state (hero and install band).
import { Fragment } from 'react';
import { CopyControl } from '@/components/molecules/copy-control';
import { SegmentedPill } from '@/components/molecules/segmented-pill';
import { useInstallOs } from '@/components/providers/install-os-provider';
import { cn } from '@/lib/helpers/cn';
import {
  INSTALL_COMMANDS,
  INSTALL_PLATFORM_LABELS,
  INSTALL_PLATFORMS,
} from '@/lib/constants/install-commands';
import { commandSegments } from '@/lib/helpers/install-commands';
import { getSiteDictionary } from '@/lib/helpers/site-translations';
import type { InstallCommandProps } from './install-command.types';

const options = INSTALL_PLATFORMS.map((value) => ({
  value,
  label: INSTALL_PLATFORM_LABELS[value],
}));

/**
 * Joins a trailing pipe (`| sh`, `| iex`) onto the segment before it so the
 * pipe never orphans onto its own wrapped line at narrow desktop widths.
 */
function groupTrailingPipe(segments: readonly string[]): readonly string[] {
  const last = segments.at(-1);
  const prev = segments.at(-2);
  if (last?.startsWith('| ') && prev !== undefined) {
    return [...segments.slice(0, -2), `${prev}${last}`];
  }
  return segments;
}

/**
 * OS tabs above the one-line installer. The command breaks only at `/`
 * and spaces, keeping the trailing pipe attached to the script name.
 */
export function InstallCommand({
  lang,
  size = 'hero',
  className,
}: InstallCommandProps) {
  const t = getSiteDictionary(lang);
  const { platform, setPlatform } = useInstallOs();
  const command = INSTALL_COMMANDS[platform];
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <SegmentedPill
        label={t.os}
        options={options}
        value={platform}
        onChange={setPlatform}
      />
      <div
        role="tabpanel"
        aria-label={INSTALL_PLATFORM_LABELS[platform]}
        className="bg-ip-sunken flex min-h-14 items-center gap-3 rounded-[12px] py-2 pr-2 pl-4.5"
      >
        <code className="text-ip-text-primary min-w-0 flex-1 font-mono text-sm/5.5">
          {groupTrailingPipe(commandSegments(command)).map((segment, index) => (
            <Fragment key={`${segment}-${index}`}>
              {index > 0 ? <wbr /> : null}
              <span className="whitespace-pre">{segment}</span>
            </Fragment>
          ))}
        </code>
        <CopyControl
          text={command}
          label={t.copyInstall}
          copyText={t.copy}
          copiedText={t.copied}
          variant={size === 'hero' ? 'labelled' : 'boxed'}
        />
      </div>
    </div>
  );
}
