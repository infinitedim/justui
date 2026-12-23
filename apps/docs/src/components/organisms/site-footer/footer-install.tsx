'use client';

// Client leaf: reads the active InstallOsProvider platform so the footer stays synced with hero tabs.
import { Fragment } from 'react';
import { CopyControl } from '@/components/molecules/copy-control';
import { useInstallOs } from '@/components/providers/install-os-provider';
import { commandSegments } from '@/lib/helpers/install-commands';
import { INSTALL_COMMANDS } from '@/lib/constants/install-commands';

export interface FooterInstallProps {
  label: string;
  copyText: string;
  copiedText: string;
}

/** Compact install bar inside the site footer, synced with hero OS selection. */
export function FooterInstall({
  label,
  copyText,
  copiedText,
}: FooterInstallProps) {
  const { platform } = useInstallOs();
  const command = INSTALL_COMMANDS[platform];
  const segments = commandSegments(command);

  return (
    <div className="bg-ip-sunken border-ip-border-subtle flex items-center justify-between gap-2 rounded-[10px] border py-1.5 pr-1.5 pl-3.5">
      <code className="text-ip-text-primary min-w-0 flex-1 font-mono text-[13px]/5">
        {segments.map((segment, index) => (
          <Fragment key={segment}>
            {index > 0 ? <wbr /> : null}
            <span className="whitespace-pre">{segment}</span>
          </Fragment>
        ))}
      </code>
      <CopyControl
        text={command}
        variant="boxed"
        label={label}
        copyText={copyText}
        copiedText={copiedText}
        className="shrink-0"
      />
    </div>
  );
}
