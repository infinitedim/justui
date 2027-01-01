'use client';

// Client leaf: focus stays in the sheet demonstration until it is dismissed.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { KitButton } from '@/components/runner-kit/kit-actions';
import { KitSheet } from '@/components/runner-kit/kit-surfaces';
import { cn } from '@/lib/helpers/cn';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import type { Locale } from '@/lib/types';

export type SheetDirection = 'bottom' | 'top' | 'left' | 'right';

export interface SheetConfig {
  title: string;
  direction: SheetDirection;
  barrierDismissable: boolean;
}

const ALIGNMENT = {
  bottom: 'items-end justify-center',
  top: 'items-start justify-center',
  left: 'items-stretch justify-start',
  right: 'items-stretch justify-end',
} as const satisfies Record<SheetDirection, string>;

const SURFACE_CLASSES = {
  bottom: 'w-full max-w-none pb-16',
  top: 'w-full max-w-none rounded-t-none rounded-b-(--ip-radius-card) pt-3 pb-16',
  left: 'h-full w-48 max-w-60 rounded-l-none rounded-r-(--ip-radius-card) pt-4 pb-16 [&>span]:hidden',
  right:
    'h-full w-48 max-w-60 rounded-r-none rounded-l-(--ip-radius-card) pt-4 pb-16 [&>span]:hidden',
} as const satisfies Record<SheetDirection, string>;

function SheetBarrier({
  dismissable,
  onClose,
}: {
  dismissable: boolean;
  onClose: () => void;
}) {
  return (
    <button
      type="button"
      aria-hidden="true"
      tabIndex={-1}
      disabled={!dismissable}
      onPointerDown={(event) => event.preventDefault()}
      onClick={onClose}
      className="bg-scrim absolute inset-0"
    />
  );
}

function SheetOverlay({
  config,
  lang,
  onClose,
}: {
  config: SheetConfig;
  lang: Locale;
  onClose: (restoreFocus: boolean) => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const t = getKitDictionary(lang);
  useEffect(() => {
    closeButton.current?.focus();
  }, []);
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose(true);
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      closeButton.current?.focus();
    }
  }
  const isVertical =
    config.direction === 'bottom' || config.direction === 'top';
  return (
    <div
      className={cn('absolute inset-0 z-10 flex', ALIGNMENT[config.direction])}
    >
      <SheetBarrier
        dismissable={config.barrierDismissable}
        onClose={() => onClose(true)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={config.title}
        onBlur={(event) => {
          // Keep the demo local to the stage so docs controls remain usable.
          if (
            event.relatedTarget instanceof Node &&
            !event.currentTarget.contains(event.relatedTarget)
          ) {
            onClose(false);
          }
        }}
        className={cn(
          'relative flex',
          isVertical ? 'w-full' : 'h-full max-w-60'
        )}
      >
        <KitSheet
          title={config.title}
          className={cn('wrap-break-word', SURFACE_CLASSES[config.direction])}
        />
        <div className="absolute right-4 bottom-3">
          <KitButton
            ref={closeButton}
            variant="secondary"
            size="sm"
            className="min-h-11 min-w-11"
            onClick={() => onClose(true)}
            onKeyDown={handleKeyDown}
          >
            {t.cancel}
          </KitButton>
        </div>
      </div>
    </div>
  );
}

export function SheetFallback({
  config,
  lang,
}: {
  config: SheetConfig;
  lang: Locale;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const restore = useRef(false);
  const t = getKitDictionary(lang);
  useLayoutEffect(() => {
    if (!open && restore.current) {
      restore.current = false;
      trigger.current?.focus();
    }
  }, [open]);
  function close(restoreFocus: boolean) {
    restore.current = restoreFocus;
    setOpen(false);
  }
  return (
    <>
      <KitButton
        ref={trigger}
        variant="secondary"
        aria-haspopup="dialog"
        aria-hidden={open || undefined}
        inert={open}
        className="min-h-11 min-w-11"
        onClick={() => setOpen(true)}
        tabIndex={open ? -1 : 0}
      >
        {t.share}
      </KitButton>
      {open ? (
        <SheetOverlay config={config} lang={lang} onClose={close} />
      ) : null}
    </>
  );
}
