export const ASM_PARTS = [
  'card',
  'switch',
  'slider',
  'input',
  'checkbox',
  'button',
  'toast',
] as const;

export type AssemblyPart = (typeof ASM_PARTS)[number];

interface Point {
  x: number;
  y: number;
}

interface MeasuredRow {
  part: AssemblyPart;
  left: Point;
  right: Point;
  pillWidth: number;
}

export interface AssemblyRow {
  part: AssemblyPart;
  y: number;
  left: Point;
  right: Point;
  leftPath: string;
  rightPath: string;
}

const SPACING = 34;
const PILL_GUTTER = 6;
const CARD_RUN = 14;
const PILL_RUN = 12;

function elbow(from: Point, endX: number, endY: number, direction: 1 | -1) {
  const room = Math.max(0, (endX - from.x) * direction);
  // Keep the handoff runs when they fit and reserve room for the diagonal.
  const scale = Math.min(1, room / (CARD_RUN + PILL_RUN + 2));
  const bendStart =
    Math.round((from.x + CARD_RUN * scale * direction) * 10) / 10;
  const bendEnd = Math.round((endX - PILL_RUN * scale * direction) * 10) / 10;
  return [
    `M${from.x} ${from.y}`,
    `H${bendStart}`,
    `L${bendEnd} ${endY}`,
    `H${endX}`,
  ].join(' ');
}

export function computeAsmGeometry(
  rows: readonly MeasuredRow[],
  center: number
): AssemblyRow[] {
  let previousY = -Infinity;
  return rows.map(({ part, left, right, pillWidth }) => {
    const y = Math.max((left.y + right.y) / 2, previousY + SPACING);
    previousY = y;
    const inset = pillWidth / 2 + PILL_GUTTER;
    return {
      part,
      y,
      left,
      right,
      leftPath: elbow(left, Math.max(left.x, center - inset), y, 1),
      rightPath: elbow(right, Math.min(right.x, center + inset), y, -1),
    };
  });
}
