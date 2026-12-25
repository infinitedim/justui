'use client';

// Client leaf: provides click-to-copy feedback for token names, values, and Dart snippets.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';

interface TokenCopyButtonProps {
  value: string;
  ariaLabel: string;
  copiedLabel: string;
  failedLabel: string;
  children?: ReactNode;
  className?: string;
}

export function TokenCopyButton({
  value,
  ariaLabel,
  copiedLabel,
  failedLabel,
  children,
  className,
}: TokenCopyButtonProps) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  async function handleCopy(): Promise<void> {
    window.clearTimeout(timerRef.current);
    if (!navigator.clipboard) {
      setStatus('failed');
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      setStatus('copied');
      timerRef.current = window.setTimeout(() => setStatus('idle'), 1200);
    } catch {
      setStatus('failed');
      timerRef.current = window.setTimeout(() => setStatus('idle'), 1600);
    }
  }

  const Icon = status === 'copied' ? Check : Copy;
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={() => void handleCopy()}
      className={cn(
        'hover:bg-hover inline-flex min-h-6 min-w-6 cursor-pointer items-center gap-1.5 rounded-(--just-radius-sm) px-1.5 py-0.5 text-left transition-colors duration-150 motion-reduce:transition-none',
        className
      )}
    >
      {children}
      <Icon
        size={13}
        aria-hidden="true"
        className={cn(
          'shrink-0',
          status === 'copied' ? 'text-foreground' : 'text-tertiary'
        )}
      />
      <span role="status" className="sr-only">
        {status === 'copied'
          ? copiedLabel
          : status === 'failed'
            ? failedLabel
            : ''}
      </span>
    </button>
  );
}
