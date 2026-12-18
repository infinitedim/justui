'use client';

// Client leaf: focus stays in the dialog demonstration until it is dismissed.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { CircleX } from 'lucide-react';
import { KitButton } from '@/components/runner-kit/kit-actions';
import { cn } from '@/lib/cn';
import type { Locale } from '@/lib/i18n';
import { kitSurface, kitCardTitle } from '@/lib/kit-classes';
import { getKitDictionary } from '@/lib/kit-translations';
import type { DialogConfig } from './dialog-playground';

const ALIGNMENT = {
  center: 'items-center',
  top: 'items-start',
  bottom: 'items-end',
};

function Grabber() {
  return (
    <div
      aria-hidden="true"
      className="bg-ip-border-control mx-auto mb-3 h-1 w-8 rounded-full"
    />
  );
}

function DialogOverlay({
  config,
  lang,
  onClose,
}: {
  config: DialogConfig;
  lang: Locale;
  onClose: () => void;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const t = getKitDictionary(lang);
  useEffect(() => {
    cancel.current?.focus();
  }, []);
  function handleKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      (event.currentTarget === cancel.current
        ? confirm
        : cancel
      ).current?.focus();
    }
  }
  return (
    <div
      className={cn(
        'absolute inset-0 z-10 flex justify-center p-4',
        ALIGNMENT[config.position]
      )}
    >
      <button
        type="button"
        aria-label={t.cancel}
        tabIndex={-1}
        disabled={!config.barrierDismissable}
        onClick={onClose}
        className="bg-scrim absolute inset-0"
      />
      <div
        role="dialog"
        aria-label={config.title}
        className={cn(
          kitSurface,
          'bg-ip-raised relative w-full max-w-64 p-4 shadow-(--ip-shadow-lg)',
          config.position === 'top' && 'rounded-t-none',
          config.position === 'bottom' && 'rounded-b-none'
        )}
      >
        {config.position === 'bottom' ? <Grabber /> : null}
        <p className={cn(kitCardTitle, 'wrap-break-word')}>{config.title}</p>
        <div className="mt-3.5 flex flex-wrap justify-end gap-2">
          <KitButton
            ref={cancel}
            variant="secondary"
            size="sm"
            onClick={onClose}
            onKeyDown={handleKey}
          >
            {t.cancel}
          </KitButton>
          <KitButton
            ref={confirm}
            variant="destructive"
            size="sm"
            onClick={onClose}
            onKeyDown={handleKey}
          >
            <CircleX size={16} aria-hidden="true" />
            {t.discard}
          </KitButton>
        </div>
      </div>
    </div>
  );
}

export function DialogFallback({
  config,
  lang,
}: {
  config: DialogConfig;
  lang: Locale;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const t = getKitDictionary(lang);
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  return (
    <>
      <KitButton
        ref={trigger}
        variant="destructive"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        tabIndex={open ? -1 : 0}
      >
        <CircleX size={18} aria-hidden="true" />
        {t.discard}
      </KitButton>
      {open ? (
        <DialogOverlay config={config} lang={lang} onClose={close} />
      ) : null}
    </>
  );
}
