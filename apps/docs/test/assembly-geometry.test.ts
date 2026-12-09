import { describe, expect, it } from 'vitest';
import { computeAsmGeometry } from '@/components/organisms/two-runners/assembly-geometry';

describe('assembly leader geometry', () => {
  it('meets each anchor and leaves room between consecutive pills', () => {
    const rows = computeAsmGeometry(
      [
        {
          part: 'card',
          left: { x: 300, y: 30 },
          right: { x: 500, y: 38 },
          pillWidth: 72,
        },
        {
          part: 'switch',
          left: { x: 300, y: 49 },
          right: { x: 500, y: 51 },
          pillWidth: 90,
        },
      ],
      400
    );
    expect(rows.map((row) => row.y)).toEqual([34, 68]);
    expect(rows[0]?.leftPath).toBe('M300 30 H314 L346 34 H358');
    expect(rows[0]?.rightPath).toBe('M500 38 H486 L454 34 H442');
    expect(rows[1]?.leftPath.endsWith('68 H349')).toBe(true);
  });

  it('keeps short elbows between their anchor and pill', () => {
    const [row] = computeAsmGeometry(
      [
        {
          part: 'toast',
          left: { x: 86, y: 50 },
          right: { x: 114, y: 50 },
          pillWidth: 12,
        },
      ],
      100
    );
    expect(row?.leftPath).toMatch(/^M86 50 H86\.66[\d]+ L87\.33[\d]+ 50 H88$/);
    expect(row?.rightPath).toMatch(
      /^M114 50 H113\.33[\d]+ L112\.66[\d]+ 50 H112$/
    );
  });
});
