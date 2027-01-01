'use client';

// Client leaf: trigger and dismiss controls for the toast preview fallback.
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { CircleX, Info, X } from 'lucide-react';
import { KitButton } from '@/components/runner-kit/kit-actions';
import { KitToast } from '@/components/runner-kit/kit-surfaces';
import { kitSurface } from '@/lib/constants/kit-classes';
import { cn } from '@/lib/helpers/cn';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import type { Locale } from '@/lib/types';

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';
export type ToastPosition =
  | 'topLeft'
  | 'topCenter'
  | 'topRight'
  | 'bottomLeft'
  | 'bottomCenter'
  | 'bottomRight';

export interface ToastConfig {
  title: string;
  description: string;
  variant: ToastVariant;
  position: ToastPosition;
}

const POSITION_CLASSES = {
  topLeft: 'items-start justify-start',
  topCenter: 'items-start justify-center',
  topRight: 'items-start justify-end',
  bottomLeft: 'items-end justify-start',
  bottomCenter: 'items-end justify-center',
  bottomRight: 'items-end justify-end',
} as const satisfies Record<ToastPosition, string>;

function ToastCard({ config }: { config: ToastConfig }) {
  if (config.variant === 'success' || config.variant === 'warning') {
    return (
      <KitToast
        title={config.title}
        body={config.description}
        tone={config.variant}
        announce
        className="w-64 pr-11 wrap-break-word"
      />
    );
  }
  const isError = config.variant === 'error';
  const Icon = isError ? CircleX : Info;
  const statusColor = isError ? 'text-ip-error' : 'text-ip-text-primary';
  return (
    <div
      role="status"
      className={cn(
        kitSurface,
        'flex w-64 max-w-full items-start gap-3 py-3.5 pr-11 pl-4 shadow-(--ip-shadow-lg)',
        isError ? 'bg-ip-error-tint' : 'bg-ip-raised'
      )}
    >
      <Icon
        size={18}
        aria-hidden="true"
        className={cn(statusColor, 'mt-px shrink-0')}
      />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span
          className={cn(
            statusColor,
            'text-sm font-(--ip-strong-weight) wrap-break-word'
          )}
        >
          {config.title}
        </span>
        <span className="text-ip-text-secondary text-[13px]/4.5 wrap-break-word">
          {config.description}
        </span>
      </div>
    </div>
  );
}

function ToastOverlay({
  config,
  lang,
  onClose,
}: {
  config: ToastConfig;
  lang: Locale;
  onClose: () => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const t = getKitDictionary(lang);
  useEffect(() => {
    closeButton.current?.focus();
  }, []);
  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }
  return (
    <div
      className={cn(
        'pointer-events-none absolute inset-0 z-10 flex p-3',
        POSITION_CLASSES[config.position]
      )}
    >
      <div className="pointer-events-auto relative max-w-full">
        <ToastCard config={config} />
        <button
          ref={closeButton}
          type="button"
          aria-label={t.cancel}
          onClick={onClose}
          onKeyDown={handleKeyDown}
          className="text-ip-text-secondary hover:bg-ip-hover absolute top-0.5 right-0.5 flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-(--just-radius-sm)"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function ToastFallback({
  config,
  lang,
}: {
  config: ToastConfig;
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
  function close() {
    restore.current = true;
    setOpen(false);
  }
  return (
    <>
      <KitButton
        ref={trigger}
        variant="secondary"
        className="min-h-11 min-w-11"
        onClick={() => setOpen(true)}
      >
        {t.save}
      </KitButton>
      {open ? (
        <ToastOverlay config={config} lang={lang} onClose={close} />
      ) : null}
    </>
  );
}
