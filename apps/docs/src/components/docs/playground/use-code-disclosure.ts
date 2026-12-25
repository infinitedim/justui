'use client';

// Client leaf: manages CopyCode expand/collapse animation state.
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/helpers/prefers-reduced-motion';
import { animateDisclosure } from './disclosure-motion';

export function useCodeDisclosure(initiallyExpanded: boolean) {
  const [expanded, setExpanded] = useState(initiallyExpanded);
  const [renderedOpen, setRenderedOpen] = useState(initiallyExpanded);
  const panelRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const closingRef = useRef(false);

  useEffect(() => () => animationRef.current?.cancel(), []);

  function setOpenImmediate(next: boolean): void {
    animationRef.current?.cancel();
    animationRef.current = null;
    closingRef.current = false;
    setExpanded(next);
    setRenderedOpen(next);
  }

  function toggleExpanded(): void {
    const panel = panelRef.current;
    const isOpening = !expanded || closingRef.current;
    if (!panel || prefersReducedMotion() || !panel.animate) {
      setOpenImmediate(isOpening);
      return;
    }
    const isCurrentlyOpen = !panel.hidden;
    closingRef.current = !isOpening;
    if (isOpening) panel.hidden = false;
    setExpanded(isOpening);
    if (isOpening) setRenderedOpen(true);
    const next = animateDisclosure({
      content: panel,
      isOpening,
      isCurrentlyOpen,
      activeAnimation: animationRef.current,
      onFinish: () => {
        if (animationRef.current !== next) return;
        if (!isOpening) {
          setRenderedOpen(false);
          closingRef.current = false;
        }
        animationRef.current = null;
      },
    });
    animationRef.current = next;
  }

  return { expanded, renderedOpen, panelRef, setOpenImmediate, toggleExpanded };
}
