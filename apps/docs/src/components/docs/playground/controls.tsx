'use client';

// Client leaf: controls edit the current configuration and keep invalid drafts.
import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { StatusMessage } from '@/components/atoms/status-message';
import { cn } from '@/lib/cn';
import { isPlaygroundText } from '@/lib/playground-code';

interface ChoiceProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
  hideLabel?: boolean;
  className?: string;
}

/** Single-select control with radio keyboard navigation and visible selection. */
export function ChoiceField<T extends string>({
  label,
  options,
  value,
  onChange,
  hideLabel,
  className,
}: ChoiceProps<T>) {
  const id = useId();
  return (
    <div className={cn('min-w-0', className)}>
      <span
        id={id}
        className={cn(
          'mb-1.5 block text-sm font-medium',
          hideLabel && 'sr-only'
        )}
      >
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={id}
        className="flex flex-wrap gap-1.5"
      >
        {options.map((option, index) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={option === value}
            tabIndex={option === value ? 0 : -1}
            onClick={() => onChange(option)}
            onKeyDown={(event) => {
              const direction = ['ArrowLeft', 'ArrowUp'].includes(event.key)
                ? -1
                : 1;
              if (
                ![
                  'ArrowLeft',
                  'ArrowUp',
                  'ArrowRight',
                  'ArrowDown',
                  'Home',
                  'End',
                ].includes(event.key)
              )
                return;
              event.preventDefault();
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? options.length - 1
                    : (index + direction + options.length) % options.length;
              const selected = options[next];
              if (selected === undefined) return;
              onChange(selected);
              const buttons =
                event.currentTarget.parentElement?.querySelectorAll('button');
              buttons?.[next]?.focus();
            }}
            className={cn(
              'border-border-control min-h-11 rounded-(--just-radius-sm) border px-2.5 text-xs font-medium',
              option === value
                ? 'bg-inverse text-on-inverse border-inverse'
                : 'bg-card text-secondary hover:bg-hover'
            )}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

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
          'bg-sunken text-foreground border-border-control min-h-11 w-full rounded-(--just-radius-sm) border px-3 text-sm',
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
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.currentTarget.checked)}
        className="accent-foreground size-4 shrink-0"
      />
      {label}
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
      <legend className="text-tertiary mb-2 text-xs font-semibold">
        {label}
      </legend>
      {children}
    </fieldset>
  );
}

export function AdvancedControls({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <details className="group border-border-subtle border-t pt-2">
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
