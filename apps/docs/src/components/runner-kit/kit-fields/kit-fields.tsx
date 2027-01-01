'use client';

// Client leaf: the input validates as the visitor types.
import { useId, useRef, useState } from 'react';
import { ChevronDown, OctagonX, X } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';
import { kitField, kitFieldLabel } from '@/lib/constants/kit-classes';
import { isKitInputValid } from './input-validation';
import type { KitInputProps, KitSelectProps } from './kit-fields.types';

/**
 * Text field. Invalid values get the spec 5.3 treatment: an error border
 * (2px default, 3px neobrutalism), an octagon icon, a message and
 * `aria-invalid`.
 */
export function KitInput({
  label,
  value: controlledValue,
  defaultValue,
  onValueChange,
  rule,
  errorMessage,
  type = 'text',
  placeholder,
  disabled,
  readOnly,
  clearLabel,
  className,
}: KitInputProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [localValue, setLocalValue] = useState(defaultValue ?? '');
  const value = controlledValue ?? localValue;
  const invalid = !isKitInputValid(rule, value);
  function change(next: string) {
    if (controlledValue === undefined) setLocalValue(next);
    onValueChange?.(next);
  }
  return (
    <div className={cn('flex w-full flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cn(kitFieldLabel, 'wrap-anywhere')}>
        {label}
      </label>
      <div className="relative w-full">
        <input
          ref={input}
          id={id}
          type={type}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => change(event.currentTarget.value)}
          aria-invalid={invalid}
          aria-describedby={invalid ? `${id}-error` : undefined}
          className={cn(
            kitField,
            'placeholder:text-ip-text-tertiary',
            invalid && 'border-ip-error border-(length:--ip-error-width)',
            (disabled === true || readOnly === true) && 'bg-ip-sunken',
            clearLabel && value && 'pr-11'
          )}
        />
        {clearLabel && value && !readOnly ? (
          <button
            type="button"
            aria-label={clearLabel}
            disabled={disabled}
            onClick={() => {
              change('');
              input.current?.focus();
            }}
            className="text-ip-text-primary absolute inset-y-0 right-0 flex min-w-10 items-center justify-center"
          >
            <X size={16} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {invalid ? (
        <p
          id={`${id}-error`}
          className="text-ip-error neo:font-bold flex items-start gap-1.5 text-[13px]/4.5 font-medium"
        >
          <OctagonX size={16} aria-hidden="true" className="mt-px shrink-0" />
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}

/** Native select styled as a field; neobrutalism adds the flat offset. */
export function KitSelect({ label, options, className }: KitSelectProps) {
  const id = useId();
  return (
    <div className={cn('flex w-full flex-col gap-1.5', className)}>
      <label htmlFor={id} className={kitFieldLabel}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          className={cn(
            kitField,
            'cursor-pointer appearance-none pr-9 shadow-(--ip-shadow-primary)'
          )}
        >
          {options.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="text-ip-text-primary pointer-events-none absolute top-1/2 right-3 -translate-y-1/2"
        />
      </div>
    </div>
  );
}
