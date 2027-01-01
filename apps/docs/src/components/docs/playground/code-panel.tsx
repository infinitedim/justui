'use client';

// Client leaf: clipboard confirmation belongs to the current snippet only.
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Copy } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';
import { StatusMessage } from '@/components/atoms/status-message';
import { CodeLines } from '@/components/docs/highlight';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import { useCodeDisclosure } from './use-code-disclosure';

interface CopyCodeProps {
  code: string;
  dictionary?: PlaygroundDictionary;
  initiallyExpanded?: boolean;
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

interface CodeToolbarProps {
  codeId: string;
  expanded: boolean;
  copied: boolean;
  dictionary: PlaygroundDictionary;
  onToggle: () => void;
  onCopy: () => void;
}

function CodeToolbar({
  codeId,
  expanded,
  copied,
  dictionary,
  onToggle,
  onCopy,
}: CodeToolbarProps) {
  const Icon = copied ? Check : Copy;
  return (
    <div className="flex flex-wrap items-center justify-between gap-1 px-4 py-1">
      <span className="text-secondary text-xs font-semibold">Dart</span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={codeId}
          onClick={onToggle}
          className="hover:bg-hover text-foreground flex min-h-11 items-center gap-1.5 rounded-(--just-radius-sm) px-2 text-sm font-medium"
        >
          {expanded ? dictionary.hideCode : dictionary.viewCode}
          <ChevronDown
            size={15}
            aria-hidden="true"
            className={cn(
              'transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
              expanded && 'rotate-180'
            )}
          />
        </button>
        <button
          type="button"
          onClick={onCopy}
          className="hover:bg-hover text-foreground flex min-h-11 items-center gap-2 rounded-(--just-radius-sm) px-2 text-sm font-medium"
        >
          <Icon size={15} aria-hidden="true" />
          {copied ? dictionary.copied : dictionary.copy}
        </button>
      </div>
    </div>
  );
}

function CopyStatus({
  status,
  dictionary,
}: {
  status: 'idle' | 'copied' | 'failed';
  dictionary: PlaygroundDictionary;
}) {
  return (
    <div role="status" className={status === 'failed' ? 'px-4' : 'sr-only'}>
      {status === 'copied' ? (
        dictionary.copied
      ) : status === 'failed' ? (
        <StatusMessage tone="error">{dictionary.copyFailed}</StatusMessage>
      ) : (
        ''
      )}
    </div>
  );
}

export function CopyCode({
  code,
  dictionary = playgroundTranslations.en,
  initiallyExpanded = true,
}: CopyCodeProps) {
  const codeId = useId();
  const { expanded, renderedOpen, panelRef, setOpenImmediate, toggleExpanded } =
    useCodeDisclosure(initiallyExpanded);
  const [feedback, setFeedback] = useState<{
    code: string;
    status: 'idle' | 'copied' | 'failed';
  }>({ code, status: 'idle' });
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
    const latest = ++attempt.current;
    window.clearTimeout(timer.current);
    setFeedback({ code, status: 'idle' });
    if (!navigator.clipboard) {
      setFeedback({ code, status: 'failed' });
      return setOpenImmediate(true);
    }
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      if (attempt.current === latest) {
        setFeedback({ code, status: 'failed' });
        setOpenImmediate(true);
      }
      return;
    }
    if (attempt.current !== latest) return;
    setFeedback({ code, status: 'copied' });
    timer.current = window.setTimeout(
      () => setFeedback({ code, status: 'idle' }),
      1400
    );
  }

  return (
    <div className="bg-sunken border-border-subtle min-w-0 rounded-b-(--just-radius-xl) border-t">
      <CodeToolbar
        codeId={codeId}
        expanded={expanded}
        copied={feedback.status === 'copied'}
        dictionary={dictionary}
        onToggle={toggleExpanded}
        onCopy={() => void copy()}
      />
      <CopyStatus status={feedback.status} dictionary={dictionary} />
      <div ref={panelRef} id={codeId} hidden={!renderedOpen}>
        <ScrollableCode code={code} />
      </div>
    </div>
  );
}
