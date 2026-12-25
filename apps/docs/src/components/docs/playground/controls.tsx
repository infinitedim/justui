'use client';

// Client leaf: controls edit the current configuration and keep invalid drafts.
import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { StatusMessage } from '@/components/atoms/status-message';
import { cn } from '@/lib/helpers/cn';
import { isPlaygroundText } from '@/lib/helpers/playground-code';

export { ChoiceField, SelectField } from './choice-fields';
export { NumberField } from './number-field';

interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint: string;
}

export function TextField({ label, value, onChange, hint }: TextFieldProps) {
  const id = useId();
  const [draft, setDraft] = useState(value);
  const [previous, setPrevious] = useState(value);
  if (previous !== value) {
    setPrevious(value);
    setDraft(value);
  }
  const invalid = !isPlaygroundText(draft);
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        value={draft}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setDraft(next);
          if (isPlaygroundText(next)) onChange(next);
        }}
        aria-invalid={invalid}
        aria-describedby={`${id}-hint`}
        className={cn(
          'bg-card text-foreground border-border-control min-h-11 w-full rounded-(--just-radius-md) border px-3 text-sm',
          invalid && 'border-error border-2'
        )}
      />
      <div id={`${id}-hint`} className={cn('mt-1', !invalid && 'sr-only')}>
        {invalid ? <StatusMessage tone="error">{hint}</StatusMessage> : hint}
      </div>
    </div>
  );
}

interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}

export function BooleanField({ label, checked, onChange }: ToggleProps) {
  return (
    <label className="hover:bg-hover flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-(--just-radius-sm) text-sm">
      <span>{label}</span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          'border-border-control peer-focus-visible:outline-foreground flex h-6 w-10 shrink-0 items-center rounded-full border p-0.5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-solid',
          checked ? 'border-inverse bg-inverse' : 'bg-card'
        )}
      >
        <span
          className={cn(
            'size-4 rounded-full transition-transform duration-150 motion-reduce:transition-none',
            checked ? 'bg-on-inverse translate-x-4' : 'bg-border-control'
          )}
        />
      </span>
    </label>
  );
}

export function ControlGroup({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-secondary mb-2 text-sm font-semibold">
        {label}
      </legend>
      {children}
    </fieldset>
  );
}

export function AdvancedControls({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <details
      className={cn('group border-border-subtle border-t pt-2', className)}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDown
          aria-hidden="true"
          size={16}
          className="shrink-0 group-open:rotate-180"
        />
      </summary>
      <div className="space-y-3 pb-1">{children}</div>
    </details>
  );
}
