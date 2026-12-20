import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ColorRoleTable } from '@/components/docs/color-role-table';
import { roles } from '@/lib/tokens.generated';

function rowHeadersByRole(table: HTMLElement): Map<string, HTMLElement> {
  const headers = within(table).getAllByRole('rowheader');
  const map = new Map<string, HTMLElement>();
  for (const header of headers) {
    expect(header).not.toHaveAttribute('aria-label');
    expect(header).not.toHaveAttribute('aria-labelledby');
    expect(header).not.toHaveAttribute('aria-hidden', 'true');
    const key = header.textContent?.trim() ?? '';
    if (map.has(key)) throw new Error(`Duplicate rowheader ${key}`);
    map.set(key, header);
  }
  return map;
}

describe('Ink and Paper color reference', () => {
  it('keeps the scroll region reachable and exposes every role in both modes', () => {
    render(<ColorRoleTable />);
    const region = screen.getByRole('region', {
      name: 'Lowest paired contrast',
    });
    expect(region).toHaveAttribute('tabindex', '0');
    const table = within(region).getByRole('table', {
      name: 'Lowest paired contrast',
    });

    const headers = rowHeadersByRole(table);
    expect(headers.size).toBe(Object.keys(roles.light).length);
    for (const [role, lightValue] of Object.entries(roles.light)) {
      if (!hasRole(role)) throw new Error(`Unknown light role ${role}`);
      const header = headers.get(role);
      if (!header) throw new Error(`Missing rowheader for ${role}`);
      const row = header.closest('tr');
      if (!row) throw new Error(`Missing row for ${role}`);
      const [light, dark] = within(row).getAllByRole('cell');
      expect(light).toHaveTextContent(lightValue);
      expect(dark).toHaveTextContent(roles.dark[role]);
    }
  });

  it('shows measured contrast only for roles with declared pairings', () => {
    render(<ColorRoleTable />);
    const table = screen.getByRole('table', { name: 'Lowest paired contrast' });
    const headers = rowHeadersByRole(table);
    const text = headers.get('textPrimary');
    const scrim = headers.get('scrim');
    if (!text) throw new Error('Missing rowheader for textPrimary');
    if (!scrim) throw new Error('Missing rowheader for scrim');
    expect(text.closest('tr')).toHaveTextContent('14.30:1');
    expect(text.closest('tr')).toHaveTextContent('9.98:1');
    expect(scrim.closest('tr')).toHaveTextContent('No declared pairing');
  });
});

function hasRole(role: string): role is keyof typeof roles.dark {
  return Object.hasOwn(roles.dark, role);
}
