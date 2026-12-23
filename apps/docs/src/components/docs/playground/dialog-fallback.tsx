'use client';

// Client leaf: focus stays in the dialog demonstration until it is dismissed.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { CircleX } from 'lucide-react';
import { KitButton } from '@/components/runner-kit/kit-actions';
import { cn } from '@/lib/helpers/cn';
import type { Locale } from '@/lib/types/i18n';
import { kitSurface, kitCardTitle } from '@/lib/constants/kit-classes';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import type { DialogConfig } from './dialog-playground';

const ALIGNMENT = {
  center: 'items-center',
  top: 'items-start',
  bottom: 'items-end',
};

function dialogClass(position: DialogConfig['position']) {
  return cn(
    kitSurface,
    'bg-ip-raised relative w-full max-w-64 p-4 shadow-(--ip-shadow-lg)',
    position === 'top' && 'rounded-t-none',
    position === 'bottom' && 'rounded-b-none'
  );
}

function Grabber() {
  return (
    <div
      aria-hidden="true"
      className="bg-ip-border-control mx-auto mb-3 h-1 w-8 rounded-full"
    />
  );
}

function DialogBarrier({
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

function DialogOverlay({
  config,
  lang,
  onClose,
}: {
  config: DialogConfig;
  lang: Locale;
  onClose: (restoreFocus: boolean) => void;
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
      onClose(true);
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
      <DialogBarrier
        dismissable={config.barrierDismissable}
        onClose={() => onClose(true)}
      />
      <div
        role="dialog"
        aria-label={config.title}
        onBlur={(event) => {
          // The example is local to the stage. Leave the docs controls usable.
          if (
            event.relatedTarget instanceof Node &&
            !event.currentTarget.contains(event.relatedTarget)
          )
            onClose(false);
        }}
        className={dialogClass(config.position)}
      >
        {config.position === 'bottom' ? <Grabber /> : null}
        <p className={cn(kitCardTitle, 'wrap-break-word')}>{config.title}</p>
        <div className="mt-3.5 flex flex-wrap justify-end gap-2">
          <KitButton
            ref={cancel}
            variant="secondary"
            size="sm"
            className="min-h-11 min-w-11"
            onClick={() => onClose(true)}
            onKeyDown={handleKey}
          >
            {t.cancel}
          </KitButton>
          <KitButton
            ref={confirm}
            variant="destructive"
            size="sm"
            className="min-h-11 min-w-11"
            onClick={() => onClose(true)}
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
        variant="destructive"
        aria-haspopup="dialog"
        aria-hidden={open || undefined}
        inert={open}
        className="min-h-11 min-w-11"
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
