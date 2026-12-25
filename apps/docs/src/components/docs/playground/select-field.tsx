'use client';

// Client leaf: custom select-only combobox styled with docs tokens.
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  applySelectAction,
  resolveSelectKeyAction,
  useListboxReveal,
  useOutsideDismiss,
} from './select-field-helpers';
import { SelectListbox, SelectTrigger } from './select-field-parts';

export interface SelectionProps<T extends string> {
  label: string;
  options: readonly T[];
  value: T;
  onChange: (value: T) => void;
}

/** Custom select-only combobox aligned with Ink and Paper docs tokens. */
export function SelectField<T extends string>({
  label,
  options,
  value,
  onChange,
}: SelectionProps<T>) {
  const triggerId = useId();
  const labelId = useId();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const selectedIndex = Math.max(0, options.indexOf(value));
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(selectedIndex);
  useOutsideDismiss(containerRef, open, setOpen);
  useListboxReveal(listboxRef, open);
  const openAt = (index: number) => {
    setActiveIndex(index);
    setOpen(true);
  };
  const close = () => setOpen(false);
  const selectOption = (option: T) => {
    onChange(option);
    setOpen(false);
    triggerRef.current?.focus();
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) =>
    applySelectAction(
      resolveSelectKeyAction(event, open, options, selectedIndex, activeIndex),
      options,
      () => event.preventDefault(),
      { openAt, close, move: setActiveIndex, select: selectOption }
    );
  return (
    <div ref={containerRef} className="min-w-0">
      <label
        htmlFor={triggerId}
        id={labelId}
        className="mb-1.5 block text-sm font-medium"
      >
        {label}
      </label>
      <div className="relative">
        <SelectTrigger
          triggerRef={triggerRef}
          containerRef={containerRef}
          triggerId={triggerId}
          labelId={labelId}
          listboxId={listboxId}
          value={value}
          open={open}
          activeIndex={activeIndex}
          onToggle={() => (open ? close() : openAt(selectedIndex))}
          onKeyDown={handleKeyDown}
          onClose={close}
        />
        {open ? (
          <SelectListbox
            listboxRef={listboxRef}
            listboxId={listboxId}
            labelId={labelId}
            options={options}
            value={value}
            activeIndex={activeIndex}
            onHover={setActiveIndex}
            onSelect={selectOption}
          />
        ) : null}
      </div>
    </div>
  );
}
