import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/helpers/prefers-reduced-motion';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import type { AssemblyPart, AssemblyRow } from './assembly-geometry';

function drawLines(svg: SVGSVGElement): Animation[] {
  const animations: Animation[] = [];
  svg.querySelectorAll('path, circle').forEach((element, index) => {
    // Each pair of path/circle endpoints belongs to a single numbered part.
    const delay = Math.floor(index / 4) * 32;
    const isLine = element.tagName === 'path';
    animations.push(
      element.animate(
        isLine
          ? [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }]
          : [{ opacity: 0 }, { opacity: 1 }],
        isLine
          ? { delay, duration: 380, fill: 'backwards' }
          : { delay: delay + 260, duration: 120, fill: 'backwards' }
      )
    );
  });
  return animations;
}

function useAssemblyDraw(hasRows: boolean) {
  const ref = useRef<SVGSVGElement>(null);
  const played = useRef(false);
  const reduced = useReducedMotion();

  useEffect(() => {
    const svg = ref.current;
    if (!svg || !hasRows || played.current) return;
    if (reduced || prefersReducedMotion()) {
      played.current = true;
      return;
    }
    if (
      typeof IntersectionObserver === 'undefined' ||
      typeof svg.animate !== 'function'
    )
      return;
    let animations: Animation[] = [];
    let disposed = false;
    const observer = new IntersectionObserver((entries) => {
      if (disposed || !entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      played.current = true;
      if (!prefersReducedMotion()) animations = drawLines(svg);
    });
    observer.observe(svg);
    return () => {
      disposed = true;
      observer.disconnect();
      animations.forEach((animation) => animation.cancel());
    };
  }, [hasRows, reduced]);
  return ref;
}

export function AssemblySvg({
  rows,
  active,
}: {
  rows: AssemblyRow[];
  active: AssemblyPart | null;
}) {
  const ref = useAssemblyDraw(rows.length > 0);
  return (
    <svg
      ref={ref}
      data-asm-svg=""
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-2 size-full overflow-visible max-[960px]:hidden min-[960px]:block"
    >
      {rows.map(({ part, left, right, leftPath, rightPath }) => (
        <g
          key={part}
          className={
            part === active ? 'text-ip-text-primary' : 'text-ip-border-control'
          }
          strokeWidth={part === active ? 2 : 1.5}
          data-asm-row={part}
        >
          {[
            { point: left, path: leftPath, side: 'a' },
            { point: right, path: rightPath, side: 'b' },
          ].map(({ point, path, side }) => (
            <g key={side} data-asm-side={side}>
              <path
                data-l={part}
                d={path}
                fill="none"
                stroke="currentColor"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray={1}
              />
              <circle
                data-l={part}
                cx={point.x}
                cy={point.y}
                r={3}
                fill="currentColor"
              />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
