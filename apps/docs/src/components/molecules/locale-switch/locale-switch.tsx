'use client';

// Client leaf: manages dropdown menu trigger state and outside pointer dismissal.
import { ChevronDown } from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/lib/helpers/cn';
import type { Locale } from '@/lib/types/i18n';
import { locales } from '@/lib/constants/i18n';
import type { LocaleSwitchProps } from './locale-switch.types';
import { LocaleSwitchMenu } from './locale-switch-menu';
import { animateLangClose } from './locale-switch-motion';

const DEFAULT_LOCALE_NAMES: Record<Locale, string> = {
  en: 'English',
  id: 'Bahasa Indonesia',
  cn: '\u7b80\u4f53\u4e2d\u6587',
};

function useOutsidePointerClose(
  containerRef: React.RefObject<HTMLDivElement | null>,
  open: boolean,
  onOutside: () => void
): void {
  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: PointerEvent): void {
      const container = containerRef.current;
      if (
        container &&
        event.target instanceof Node &&
        !container.contains(event.target)
      ) {
        onOutside();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [containerRef, onOutside, open]);
}

interface LocaleTriggerProps {
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  triggerId: string;
  menuId: string;
  lang: Locale;
  open: boolean;
  ariaLabel: string;
  onToggle: (pointerActivated: boolean) => void;
  onOpenFromKey: (index: number) => void;
}

function LocaleTrigger({
  triggerRef,
  triggerId,
  menuId,
  lang,
  open,
  ariaLabel,
  onToggle,
  onOpenFromKey,
}: LocaleTriggerProps) {
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      onOpenFromKey(0);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      onOpenFromKey(locales.length - 1);
    }
  }

  return (
    <button
      ref={triggerRef}
      id={triggerId}
      type="button"
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={menuId}
      aria-label={`${lang.toUpperCase()} - ${ariaLabel}`}
      // Native keyboard activation dispatches a click with zero click count.
      onClick={(event) => onToggle(event.detail > 0)}
      onKeyDown={handleKeyDown}
      className={cn(
        'text-ip-text-secondary hover:bg-ip-hover hover:text-ip-text-primary inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-1 rounded-[8px] px-2.5 text-[14px] font-semibold tracking-[0.04em] transition-colors duration-150',
        open && 'bg-ip-hover text-ip-text-primary'
      )}
    >
      <span className="uppercase">{lang}</span>
      <ChevronDown
        size={14}
        aria-hidden="true"
        className={cn(
          'transition-transform duration-240 motion-reduce:transition-none',
          open && 'rotate-180'
        )}
      />
    </button>
  );
}

/**
 * Dropdown language switcher following the Landing v3 menu spec and WAI-ARIA
 * `menu` / `menuitemradio` keyboard interaction.
 */
export function LocaleSwitch({
  lang,
  label,
  localeNames = DEFAULT_LOCALE_NAMES,
  triggerAriaLabel,
  hrefs,
  prefetch,
  className,
}: LocaleSwitchProps) {
  const triggerId = useId();
  const menuId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const openIntentRef = useRef(false);

  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [initialFocusIndex, setInitialFocusIndex] = useState(0);
  const [pendingLocale, setPendingLocale] = useState<Locale | null>(null);

  function closeMenu(returnFocus: boolean): void {
    openIntentRef.current = false;
    setOpen(false);
    if (returnFocus) {
      triggerRef.current?.focus({ preventScroll: true });
    }
    animateLangClose(menuRef.current, () => {
      if (!openIntentRef.current) {
        setShown(false);
        setPendingLocale(null);
      }
    });
  }

  function openMenu(focusIndex: number): void {
    openIntentRef.current = true;
    setPendingLocale(null);
    setInitialFocusIndex(focusIndex);
    setOpen(true);
    setShown(true);
  }

  useOutsidePointerClose(containerRef, open, () => closeMenu(false));

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <LocaleTrigger
        triggerRef={triggerRef}
        triggerId={triggerId}
        menuId={menuId}
        lang={lang}
        open={open}
        ariaLabel={triggerAriaLabel ?? label}
        onToggle={(pointerActivated) => {
          if (open) {
            closeMenu(true);
          } else {
            openMenu(pointerActivated ? Math.max(0, locales.indexOf(lang)) : 0);
          }
        }}
        onOpenFromKey={openMenu}
      />

      {shown ? (
        <LocaleSwitchMenu
          menuId={menuId}
          label={label}
          lang={lang}
          activeLocale={pendingLocale ?? lang}
          localeNames={localeNames}
          hrefs={hrefs}
          prefetch={prefetch}
          open={open}
          initialFocusIndex={initialFocusIndex}
          menuRef={menuRef}
          onClose={closeMenu}
          onSelectOtherLocale={(nextLocale) => {
            setPendingLocale(nextLocale);
            closeMenu(false);
          }}
        />
      ) : null}
    </div>
  );
}
