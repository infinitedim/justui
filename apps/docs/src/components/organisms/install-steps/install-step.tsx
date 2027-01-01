import { CopyControl } from '@/components/molecules/copy-control';
import { cn } from '@/lib/helpers/cn';
import type {
  CommandBoxProps,
  InstallStepProps,
  WrittenFilesProps,
  WrittenLineProps,
} from './install-steps.types';

/**
 * One timeline row inside InstallSteps: circular step numeral, vertical rule
 * connector (`scaleY`), step explanation, interactive command box, and paths.
 */
export function InstallStep({
  number,
  title,
  description,
  children,
  writes,
}: InstallStepProps) {
  return (
    <li className="grid grid-cols-[40px_minmax(0,1fr)] items-start gap-4 pb-12 min-[960px]:grid-cols-[48px_minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,0.95fr)] min-[960px]:gap-x-[clamp(20px,2.5vw,40px)] min-[960px]:pb-16">
      <div className="relative flex justify-center self-stretch max-[959px]:row-span-3">
        <span
          data-step-node
          className="border-ip-text-primary bg-ip-text-primary text-ip-canvas relative z-1 flex size-10 items-center justify-center rounded-[999px] border-[1.5px] text-base font-bold transition-[background-color,color,border-color] duration-200 ease-out"
        >
          {number}
        </span>
        <span
          aria-hidden="true"
          className="bg-ip-border-subtle absolute top-12 -bottom-10 left-1/2 ml-[-0.75px] w-[1.5px] min-[960px]:-bottom-14"
        />
        <span
          data-step-rule
          aria-hidden="true"
          className="bg-ip-text-primary absolute top-12 -bottom-10 left-1/2 ml-[-0.75px] w-[1.5px] origin-top min-[960px]:-bottom-14"
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2 pt-1.5">
        <h3 className="m-0 text-[clamp(20px,1.8vw,24px)] leading-tight font-bold tracking-[-0.01em]">
          {title}
        </h3>
        <p className="text-ip-text-secondary m-0 max-w-[40ch] text-base/6.5 text-pretty">
          {description}
        </p>
      </div>
      <div className="min-w-0">{children}</div>
      {writes}
    </li>
  );
}

/** A one-line CLI command with its copy button. */
export function CommandBox({
  command,
  copyLabel,
  copyText,
  copiedText,
}: CommandBoxProps) {
  return (
    <div className="bg-ip-sunken flex min-h-11 items-center gap-2 rounded-[10px] py-1 pr-1 pl-3.5">
      <code className="text-ip-text-primary min-w-0 flex-1 font-mono text-sm wrap-anywhere">
        {command}
      </code>
      <CopyControl
        text={command}
        label={copyLabel}
        copyText={copyText}
        copiedText={copiedText}
      />
    </div>
  );
}

/** "Adds" / "Writes" / "Lands in" group in column 4. */
export function WrittenFiles({ label, children }: WrittenFilesProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1 pt-1">
      <span className="text-ip-text-tertiary text-[13px] font-semibold">
        {label}
      </span>
      {children}
    </div>
  );
}

/** One prefixed file or PATH entry under WrittenFiles. */
export function WrittenLine({ path, muted = false }: WrittenLineProps) {
  return (
    <code
      className={cn(
        'flex items-baseline gap-2 font-mono text-[13px]/6 wrap-anywhere',
        muted ? 'text-ip-text-secondary' : 'text-ip-text-primary'
      )}
    >
      <span aria-hidden="true" className="text-ip-text-tertiary">
        +
      </span>
      <span>{path}</span>
    </code>
  );
}

/** Beat 4 closing row at the bottom of the install timeline. */
export function InstallClosingBeat({
  part,
  bridge,
}: {
  part: string;
  bridge: string;
}) {
  return (
    <li className="grid grid-cols-[40px_minmax(0,1fr)] items-start gap-x-4 min-[960px]:grid-cols-[48px_minmax(0,1fr)] min-[960px]:gap-x-[clamp(20px,2.5vw,40px)]">
      <div className="flex justify-center pt-[7px]">
        <span
          data-step-node="end"
          aria-hidden="true"
          className="border-ip-text-primary bg-ip-text-primary size-3.5 rounded-[999px] border-[1.5px] transition-[background-color,border-color] duration-200 ease-out"
        />
      </div>
      <p className="m-0 max-w-[44ch] text-[clamp(19px,1.8vw,24px)] leading-[1.35] font-semibold text-balance">
        <code className="font-mono text-[0.9em]">{part}</code> {bridge}
      </p>
    </li>
  );
}
