'use client';

// Client leaf: segmented radio controls edit enum props with a sliding pill.
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from '@/lib/helpers/cn';
import { useSlidingPill } from '@/lib/hooks/use-sliding-pill';
import type { SelectionProps } from './select-field';

export { SelectField } from './select-field';

const PILL_DURATION_MS = 200;
const NAV_KEYS = [
  'ArrowLeft',
  'ArrowUp',
  'ArrowRight',
  'ArrowDown',
  'Home',
  'End',
];

function handleChoiceKeyDown<T extends string>(
  event: KeyboardEvent<HTMLButtonElement>,
  options: readonly T[],
  index: number,
  onChange: (value: T) => void
): void {
  if (!NAV_KEYS.includes(event.key)) return;
  event.preventDefault();
  const direction = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
  const next =
    event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? options.length - 1
        : (index + direction + options.length) % options.length;
  const selectedOption = options[next];
  if (selectedOption === undefined) return;
  onChange(selectedOption);
  const buttons = event.currentTarget.parentElement?.querySelectorAll('button');
  buttons?.[next]?.focus();
}

interface ChoiceProps<T extends string> extends SelectionProps<T> {
  hideLabel?: boolean;
  className?: string;
  optionClassName?: string;
  renderOption?: (option: T) => ReactNode;
}

/** Single-select control with radio keyboard navigation and sliding ink pill. */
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
  const group = useRef<HTMLDivElement | null>(null);
  const pill = useSlidingPill(group, value, 'x', PILL_DURATION_MS);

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
        ref={group}
        role="radiogroup"
        aria-labelledby={id}
        className="group/choice border-border-control relative flex min-h-11 min-w-0 items-stretch gap-0.5 rounded-(--just-radius-md) border p-0.5"
      >
        <span
          ref={pill}
          aria-hidden="true"
          className="bg-inverse pointer-events-none absolute top-0 left-0 rounded-(--just-radius-sm) opacity-0"
        />
        {options.map((option, index) => {
          const selected = option === value;
          return (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(option)}
              onKeyDown={(event) =>
                handleChoiceKeyDown(event, options, index, onChange)
              }
              className={cn(
                'relative z-1 flex min-h-9.5 min-w-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-(--just-radius-sm) px-2 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none',
                selected
                  ? 'bg-inverse text-on-inverse group-data-ready/choice:bg-transparent'
                  : 'text-secondary hover:bg-hover',
                optionClassName
              )}
            >
              {renderOption ? renderOption(option) : option}
            </button>
          );
        })}
      </div>
    </div>
  );
}
