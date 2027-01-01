'use client';

// Client leaf: trigger button and listbox popup for SelectField.
import { type KeyboardEvent, type RefObject } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';

interface SelectTriggerProps<T extends string> {
  triggerRef: RefObject<HTMLButtonElement | null>;
  containerRef: RefObject<HTMLDivElement | null>;
  triggerId: string;
  labelId: string;
  listboxId: string;
  value: T;
  open: boolean;
  activeIndex: number;
  onToggle: () => void;
  onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
  onClose: () => void;
}

export function SelectTrigger<T extends string>({
  triggerRef,
  containerRef,
  triggerId,
  labelId,
  listboxId,
  value,
  open,
  activeIndex,
  onToggle,
  onKeyDown,
  onClose,
}: SelectTriggerProps<T>) {
  return (
    <button
      ref={triggerRef}
      id={triggerId}
      type="button"
      role="combobox"
      aria-labelledby={labelId}
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-controls={open ? listboxId : undefined}
      aria-activedescendant={open ? `${listboxId}-${activeIndex}` : undefined}
      onClick={onToggle}
      onKeyDown={onKeyDown}
      onBlur={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          containerRef.current?.contains(event.relatedTarget)
        )
          return;
        onClose();
      }}
      className={cn(
        'border-border-control bg-card text-foreground hover:bg-hover flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-(--just-radius-md) border px-3 text-left text-sm transition-colors duration-150 motion-reduce:transition-none',
        open && 'bg-hover'
      )}
    >
      <span className="truncate">{value}</span>
      <ChevronDown
        aria-hidden="true"
        size={16}
        className={cn(
          'text-secondary shrink-0 transition-transform duration-150 motion-reduce:transition-none',
          open && 'rotate-180'
        )}
      />
    </button>
  );
}

interface SelectListboxProps<T extends string> {
  listboxRef: RefObject<HTMLUListElement | null>;
  listboxId: string;
  labelId: string;
  options: readonly T[];
  value: T;
  activeIndex: number;
  onHover: (index: number) => void;
  onSelect: (option: T) => void;
}

export function SelectListbox<T extends string>({
  listboxRef,
  listboxId,
  labelId,
  options,
  value,
  activeIndex,
  onHover,
  onSelect,
}: SelectListboxProps<T>) {
  return (
    <ul
      ref={listboxRef}
      id={listboxId}
      role="listbox"
      aria-labelledby={labelId}
      onMouseDown={(event) => event.preventDefault()}
      className="border-border-control bg-card absolute top-[calc(100%+4px)] left-0 z-50 max-h-60 w-full min-w-full overflow-y-auto rounded-(--just-radius-md) border p-1"
    >
      {options.map((option, index) => {
        const isSelected = option === value;
        const isActive = index === activeIndex;
        return (
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events -- Keyboard handling lives on the combobox trigger via aria-activedescendant.
          <li
            key={option}
            id={`${listboxId}-${index}`}
            role="option"
            aria-selected={isSelected}
            onMouseEnter={() => onHover(index)}
            onClick={() => onSelect(option)}
            className={cn(
              'flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-(--just-radius-sm) px-2.5 text-sm transition-colors duration-100 motion-reduce:transition-none',
              isActive ? 'bg-inverse text-on-inverse' : 'text-foreground',
              isSelected && 'font-medium'
            )}
          >
            <span className="truncate">{option}</span>
            {isSelected ? (
              <Check size={15} aria-hidden="true" className="shrink-0" />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
