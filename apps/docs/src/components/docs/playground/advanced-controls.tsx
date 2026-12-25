'use client';

// Client leaf: drives smooth open/close disclosure height and mid-flight reversal.
import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';
import { prefersReducedMotion } from '@/lib/helpers/prefers-reduced-motion';
import { animateDisclosure } from './disclosure-motion';

function useDisclosureAnimation() {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const closingRef = useRef(false);

  useEffect(() => () => animationRef.current?.cancel(), []);

  function onSummaryClick(event: MouseEvent<HTMLElement>): void {
    const details = detailsRef.current;
    const content = contentRef.current;
    if (!details || !content || prefersReducedMotion() || !content.animate) {
      return;
    }
    event.preventDefault();
    const isOpening = !details.open || closingRef.current;
    const isCurrentlyOpen = details.open;
    closingRef.current = !isOpening;
    if (isOpening) details.open = true;
    details.dataset.expanded = isOpening ? 'true' : 'false';
    const next = animateDisclosure({
      content,
      isOpening,
      isCurrentlyOpen,
      activeAnimation: animationRef.current,
      onFinish: () => {
        if (animationRef.current !== next) return;
        if (!isOpening) {
          details.open = false;
          closingRef.current = false;
        }
        animationRef.current = null;
      },
    });
    animationRef.current = next;
  }

  function onToggle(): void {
    const details = detailsRef.current;
    if (!details || closingRef.current) return;
    details.dataset.expanded = details.open ? 'true' : 'false';
  }

  return { detailsRef, contentRef, onSummaryClick, onToggle };
}

export function AdvancedControls({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const { detailsRef, contentRef, onSummaryClick, onToggle } =
    useDisclosureAnimation();
  return (
    <details
      ref={detailsRef}
      data-expanded="false"
      onToggle={onToggle}
      className={cn('group border-border-subtle border-t pt-2', className)}
    >
      <summary
        onClick={onSummaryClick}
        className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden"
      >
        {label}
        <ChevronDown
          aria-hidden="true"
          size={16}
          className="shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] group-data-[expanded=true]:rotate-180 motion-reduce:transition-none"
        />
      </summary>
      <div ref={contentRef}>
        <div className="space-y-3 pb-1">{children}</div>
      </div>
    </details>
  );
}
