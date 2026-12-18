'use client';

// Client leaf: clipboard confirmation belongs to the current snippet only.
import { useLayoutEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { StatusMessage } from '@/components/atoms/status-message';
import { CodeLines } from '@/components/docs/highlight';
import {
  playgroundTranslations,
  type PlaygroundDictionary,
} from '@/lib/playground-translations';

interface CopyCodeProps {
  code: string;
  dictionary?: PlaygroundDictionary;
}

function ScrollableCode({ code }: { code: string }) {
  return (
    <div
      role="region"
      aria-label="Dart"
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Scrollable code must be reachable by keyboard.
      tabIndex={0}
      className="max-h-80 overflow-auto"
    >
      <CodeLines code={code} className="overflow-visible pt-1 pb-4" />
    </div>
  );
}

export function CopyCode({
  code,
  dictionary = playgroundTranslations.en,
}: CopyCodeProps) {
  const [feedback, setFeedback] = useState<{
    code: string;
    status: 'idle' | 'copied' | 'failed';
  }>({
    code,
    status: 'idle',
  });
  const attempt = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  if (feedback.code !== code) setFeedback({ code, status: 'idle' });

  useLayoutEffect(
    () => () => {
      attempt.current += 1;
      window.clearTimeout(timer.current);
    },
    [code]
  );

  async function copy() {
    const latestAttempt = ++attempt.current;
    window.clearTimeout(timer.current);
    setFeedback({ code, status: 'idle' });
    if (!navigator.clipboard) {
      setFeedback({ code, status: 'failed' });
      return;
    }
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      if (attempt.current === latestAttempt)
        setFeedback({ code, status: 'failed' });
      return;
    }
    if (attempt.current !== latestAttempt) return;
    setFeedback({ code, status: 'copied' });
    timer.current = window.setTimeout(
      () => setFeedback({ code, status: 'idle' }),
      1400
    );
  }

  const copied = feedback.status === 'copied';
  const Icon = copied ? Check : Copy;
  return (
    <div className="bg-sunken border-border-subtle min-w-0 border-t">
      <div className="flex items-center justify-between gap-3 px-4 pt-2">
        <span className="text-tertiary text-xs font-medium">Dart</span>
        <button
          type="button"
          onClick={() => {
            void copy();
          }}
          className="hover:bg-hover text-foreground flex min-h-11 items-center gap-2 rounded-(--just-radius-sm) px-2 text-sm font-medium"
        >
          <Icon size={15} aria-hidden="true" />
          {copied ? dictionary.copied : dictionary.copy}
        </button>
      </div>
      <div
        role="status"
        className={feedback.status === 'failed' ? 'px-4' : 'sr-only'}
      >
        {copied ? (
          dictionary.copied
        ) : feedback.status === 'failed' ? (
          <StatusMessage tone="error">{dictionary.copyFailed}</StatusMessage>
        ) : (
          ''
        )}
      </div>
      <ScrollableCode code={code} />
    </div>
  );
}
