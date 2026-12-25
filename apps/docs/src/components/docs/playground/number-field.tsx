'use client';

// Client leaf: accessible range slider for numeric playground props.
import { useId } from 'react';
import { cn } from '@/lib/helpers/cn';

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
  className?: string;
}

/** Accessible range control with tabular readout aligned to docs tokens. */
export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  onChange,
  className,
}: NumberFieldProps) {
  const id = useId();
  return (
    <div className={cn('min-w-0', className)}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <span className="text-secondary text-sm tabular-nums">
          {value}
          {suffix}
        </span>
      </div>
      <div className="flex min-h-11 items-center">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => {
            const next = Number(event.currentTarget.value);
            if (Number.isFinite(next)) onChange(next);
          }}
          className="accent-inverse h-2 w-full cursor-pointer"
        />
      </div>
    </div>
  );
}
