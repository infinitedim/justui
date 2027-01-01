import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import {
  ASM_PARTS,
  computeAsmGeometry,
  type AssemblyRow,
} from './assembly-geometry';
import { findPart, partTarget } from './assembly-dom';

const EMPTY_ROWS: AssemblyRow[] = [];

function pixel(value: number) {
  return Math.round(value * 10) / 10;
}

function measureRows(grid: HTMLElement): AssemblyRow[] {
  const spine = grid.querySelector<HTMLElement>('[data-asm-spine]');
  const left = grid.querySelector('[data-build=a]');
  const right = grid.querySelector('[data-build=b]');
  if (!spine?.getClientRects().length || !left || !right) return EMPTY_ROWS;
  const bounds = grid.getBoundingClientRect();
  const shelf = spine.getBoundingClientRect();

  const rows = ASM_PARTS.flatMap((part) => {
    const a = findPart(left, part);
    const b = findPart(right, part);
    const pill = spine.querySelector(`[data-spine="${part}"]`);
    if (!a || !b || !pill) return [];
    const aTarget = partTarget(a, part).getBoundingClientRect();
    const bTarget = partTarget(b, part).getBoundingClientRect();
    const aEdge = (a.closest('[data-part=card]') ?? a).getBoundingClientRect();
    const bEdge = (b.closest('[data-part=card]') ?? b).getBoundingClientRect();
    return [
      {
        part,
        left: {
          x: pixel(aEdge.right - bounds.left),
          y: pixel(
            aTarget.top -
              bounds.top +
              (part === 'card' ? 30 : aTarget.height / 2)
          ),
        },
        right: {
          x: pixel(bEdge.left - bounds.left),
          y: pixel(
            bTarget.top -
              bounds.top +
              (part === 'card' ? 30 : bTarget.height / 2)
          ),
        },
        pillWidth: pixel(pill.getBoundingClientRect().width),
      },
    ];
  });
  return computeAsmGeometry(
    rows,
    pixel(shelf.left - bounds.left + shelf.width / 2)
  );
}

export function useAsmLeaders(
  gridRef: RefObject<HTMLDivElement | null>,
  layoutKey: string
) {
  const [rows, setRows] = useState(EMPTY_ROWS);
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    let frame = 0;
    let disposed = false;

    function schedule() {
      if (disposed || frame || !grid) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const next = measureRows(grid);
        setRows((previous) =>
          JSON.stringify(previous) === JSON.stringify(next) ? previous : next
        );
      });
    }

    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(schedule);
    observer?.observe(grid);
    grid
      .querySelectorAll(
        '[data-build], [data-part], [data-asm-spine], [data-spine]'
      )
      .forEach((node) => observer?.observe(node));
    window.addEventListener('resize', schedule);
    void document.fonts?.ready.then(schedule);
    schedule();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
    };
    // Save, digest or validation can move an anchor without resizing the grid.
  }, [gridRef, layoutKey]);
  return rows;
}
