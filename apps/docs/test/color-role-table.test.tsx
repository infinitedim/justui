import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ColorRoleTable } from '@/components/docs/color-role-table';
import { roles } from '@/lib/tokens.generated';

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

    expect(within(table).getAllByRole('rowheader')).toHaveLength(
      Object.keys(roles.light).length
    );
    for (const [role, lightValue] of Object.entries(roles.light)) {
      if (!hasRole(role)) throw new Error(`Unknown light role ${role}`);
      const header = within(table).getByRole('rowheader', { name: role });
      const row = header.closest('tr');
      if (!row) throw new Error(`Missing row for ${role}`);
      const [light, dark] = within(row).getAllByRole('cell');
      expect(light).toHaveTextContent(lightValue);
      expect(dark).toHaveTextContent(roles.dark[role]);
    }
  });

  it('shows measured contrast only for roles with declared pairings', () => {
    render(<ColorRoleTable />);
    const text = screen.getByRole('rowheader', { name: 'textPrimary' });
    const scrim = screen.getByRole('rowheader', { name: 'scrim' });
    expect(text.closest('tr')).toHaveTextContent('14.30:1');
    expect(text.closest('tr')).toHaveTextContent('9.98:1');
    expect(scrim.closest('tr')).toHaveTextContent('No declared pairing');
  });
});

function hasRole(role: string): role is keyof typeof roles.dark {
  return Object.hasOwn(roles.dark, role);
}
