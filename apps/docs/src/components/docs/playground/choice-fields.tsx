'use client';

// Client leaf: native select and segmented radio controls edit enum props.
import { useId, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';

interface SelectionProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}

interface ChoiceProps<T extends string> extends SelectionProps<T> {
  hideLabel?: boolean;
  className?: string;
  optionClassName?: string;
  renderOption?: (option: T) => ReactNode;
}

/** Single-select control with radio keyboard navigation and visible selection. */
export function ChoiceField<T extends string>({
  label,
  options,
  value,
  onChange,
  hideLabel,
  className,
  optionClassName,
  renderOption,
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
        className="border-border-control flex min-w-0 items-center gap-0.5 rounded-(--just-radius-md) border p-0.5"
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
              'flex min-h-11 min-w-11 flex-1 items-center justify-center gap-2 rounded-(--just-radius-sm) px-2 text-sm font-medium',
              option === value
                ? 'bg-inverse text-on-inverse'
                : 'text-secondary hover:bg-hover',
              optionClassName
            )}
          >
            {renderOption ? renderOption(option) : option}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Native select for longer or unordered choices. */
export function SelectField<T extends string>({
  label,
  options,
  value,
  onChange,
}: SelectionProps<T>) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => {
            const selected = options.find(
              (option) => option === event.currentTarget.value
            );
            if (selected !== undefined) onChange(selected);
          }}
          className="border-border-control bg-card text-foreground min-h-11 w-full appearance-none rounded-(--just-radius-md) border px-3 pe-9 text-sm"
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          size={16}
          className="text-secondary pointer-events-none absolute inset-e-3 top-1/2 -translate-y-1/2"
        />
      </div>
    </div>
  );
}
