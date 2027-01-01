'use client';

// Client leaf: the visible percentage and the track fill follow the value.
import { useId, useState } from 'react';
import { cn } from '@/lib/helpers/cn';
import { kitFieldLabel } from '@/lib/constants/kit-classes';
import type { KitSliderProps } from './kit-range.types';

const DEFAULT_VALUE = 60;

/** Native range input styled by `.ip-range` in globals.css. */
export function KitSlider({
  label,
  value: controlledValue,
  defaultValue = DEFAULT_VALUE,
  onValueChange,
  className,
}: KitSliderProps) {
  const id = useId();
  const [localValue, setLocalValue] = useState(defaultValue);
  const requestedValue = controlledValue ?? localValue;
  // The native range uses whole percentages. Keep its label and fill in sync.
  const value = Number.isFinite(requestedValue)
    ? Math.min(100, Math.max(0, Math.round(requestedValue)))
    : DEFAULT_VALUE;
  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      <div className="flex justify-between">
        <label htmlFor={id} className={kitFieldLabel}>
          {label}
        </label>
        <span className={cn(kitFieldLabel, 'tabular-nums')} aria-hidden="true">
          {value}%
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={value}
        aria-valuetext={`${value}%`}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          if (controlledValue === undefined) setLocalValue(next);
          onValueChange?.(next);
        }}
        className="ip-range"
        style={{ '--ip-range-value': `${value}%` }}
      />
    </div>
  );
}
