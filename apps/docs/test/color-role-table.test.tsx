import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ColorRoleTable } from '@/components/docs/color-role-table';
import { ColorRoleSpecimen } from '@/components/docs/tokens/color-role-specimen';
import { tokenDocsTranslations } from '@/lib/constants/token-docs-translations';
import { parts, roles } from '@/lib/tokens.generated';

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

function hasRole(role: string): role is keyof typeof roles.dark {
  return Object.hasOwn(roles.dark, role);
}

describe('ColorRoleTable semantic roles', () => {
  it('shows the same annotated UI in light and dark modes', () => {
    render(<ColorRoleSpecimen lang="en" />);
    expect(screen.getByText('Roles in a real surface')).toBeInTheDocument();
    expect(screen.getAllByText('Account details')).toHaveLength(2);
    expect(screen.getAllByText('An email address is required.')).toHaveLength(
      2
    );
  });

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
    expect(headers.size).toBe(25);
    for (const [role, lightValue] of Object.entries(roles.light)) {
      if (!hasRole(role)) throw new Error(`Unknown light role ${role}`);
      const row = headers.get(role)?.closest('tr');
      if (!row) throw new Error(`Missing row for ${role}`);
      const [light, dark] = within(row).getAllByRole('cell');
      expect(light).toHaveTextContent(lightValue);
      expect(dark).toHaveTextContent(roles.dark[role]);
    }
  });

  it('shows measured contrast and groups all roles under four headings', () => {
    render(<ColorRoleTable />);
    const table = screen.getByRole('table', { name: 'Lowest paired contrast' });
    const headers = rowHeadersByRole(table);
    expect(headers.get('textPrimary')?.closest('tr')).toHaveTextContent(
      '14.30:1'
    );
    expect(headers.get('textPrimary')?.closest('tr')).toHaveTextContent(
      /14\.30:1 with [a-zA-Z]+/
    );
    expect(headers.get('textPrimary')?.closest('tr')).toHaveTextContent(
      '9.98:1'
    );
    expect(headers.get('scrim')?.closest('tr')).toHaveTextContent(
      'No declared pairing'
    );
    for (const label of Object.values(tokenDocsTranslations.en.colors.groups)) {
      expect(within(table).getByText(label)).toBeInTheDocument();
    }
    expect(within(table).queryByText('other')).not.toBeInTheDocument();
  });

  it('explains when to use semantic roles or preset parts', () => {
    render(<ColorRoleTable />);
    expect(
      screen.getByText(tokenDocsTranslations.en.colors.semanticHelp)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Preset parts' }));
    expect(
      screen.getByText(tokenDocsTranslations.en.colors.partsHelp)
    ).toBeInTheDocument();
  });
});

describe('ColorRoleTable filtering and preset parts', () => {
  it('filters roles by name, light value, and dark value and shows empty state', () => {
    render(<ColorRoleTable />);
    const input = screen.getByRole('searchbox', {
      name: 'Filter color tokens',
    });
    fireEvent.change(input, { target: { value: 'error' } });
    expect([
      ...rowHeadersByRole(
        screen.getByRole('table', { name: 'Lowest paired contrast' })
      ).keys(),
    ]).toEqual(['error', 'errorHover', 'errorTint']);
    fireEvent.change(input, { target: { value: '#901114' } });
    expect([
      ...rowHeadersByRole(
        screen.getByRole('table', { name: 'Lowest paired contrast' })
      ).keys(),
    ]).toEqual(['error']);
    fireEvent.change(input, { target: { value: 'rgba(9, 8, 7, 0.72)' } });
    expect([
      ...rowHeadersByRole(
        screen.getByRole('table', { name: 'Lowest paired contrast' })
      ).keys(),
    ]).toEqual(['scrim']);
    fireEvent.change(input, { target: { value: 'does-not-exist' } });
    expect(screen.getByText('No matching color tokens.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('switches to preset parts and toggles between default and neobrutalism', () => {
    render(<ColorRoleTable />);
    fireEvent.click(screen.getByRole('radio', { name: 'Preset parts' }));
    const defTable = screen.getByRole('table', {
      name: 'Preset parts - Default',
    });
    const defHeaders = rowHeadersByRole(defTable);
    expect(defHeaders.size).toBe(Object.keys(parts.default.light).length);
    expect(defHeaders.get('primaryBg')?.closest('tr')).toHaveTextContent(
      parts.default.light.primaryBg
    );
    expect(defHeaders.get('primaryBg')?.closest('tr')).toHaveTextContent(
      parts.default.dark.primaryBg
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Neobrutalism' }));
    const neoRow = rowHeadersByRole(
      screen.getByRole('table', { name: 'Preset parts - Neobrutalism' })
    )
      .get('primaryBg')
      ?.closest('tr');
    expect(neoRow).toHaveTextContent(parts.neobrutalism.light.primaryBg);
    expect(neoRow).toHaveTextContent(parts.neobrutalism.dark.primaryBg);
  });

  it('annotates default shadowColor Dart usage without changing neobrutalism', () => {
    render(<ColorRoleTable />);
    fireEvent.click(screen.getByRole('radio', { name: 'Preset parts' }));
    const defShadowRow = rowHeadersByRole(
      screen.getByRole('table', { name: 'Preset parts - Default' })
    )
      .get('shadowColor')
      ?.closest('tr');
    expect(defShadowRow).toHaveTextContent('JustBrandPalette.inkShadowDark');
    expect(
      within(defShadowRow!).getByRole('button', {
        name: 'Copy Dart: context.justShadows',
      })
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Neobrutalism' }));
    const neoShadowRow = rowHeadersByRole(
      screen.getByRole('table', { name: 'Preset parts - Neobrutalism' })
    )
      .get('shadowColor')
      ?.closest('tr');
    expect(neoShadowRow).not.toHaveTextContent('inkShadowDark');
    expect(
      within(neoShadowRow!).getByRole('button', {
        name: 'Copy Dart: theme.presetTokens.resolveParts(theme.colors).shadowColor',
      })
    ).toBeInTheDocument();
  });
});

describe('ColorRoleTable copy actions', () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
  });

  it('copies role name, light value, dark value, and Dart expressions', async () => {
    render(<ColorRoleTable />);
    const table = screen.getByRole('table', { name: 'Lowest paired contrast' });
    const canvasRow = rowHeadersByRole(table).get('canvas')?.closest('tr');
    if (!canvasRow) throw new Error('Missing canvas row');
    fireEvent.click(
      within(canvasRow).getByRole('button', { name: 'Copy role: canvas' })
    );
    fireEvent.click(
      within(canvasRow).getByRole('button', {
        name: `Copy value: ${roles.light.canvas}`,
      })
    );
    fireEvent.click(
      within(canvasRow).getByRole('button', {
        name: `Copy value: ${roles.dark.canvas}`,
      })
    );
    fireEvent.click(
      within(canvasRow).getByRole('button', {
        name: 'Copy Dart: context.justColors.canvas',
      })
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(4));
    expect(writeText).toHaveBeenNthCalledWith(1, 'canvas');
    expect(writeText).toHaveBeenNthCalledWith(2, roles.light.canvas);
    expect(writeText).toHaveBeenNthCalledWith(3, roles.dark.canvas);
    expect(writeText).toHaveBeenNthCalledWith(4, 'context.justColors.canvas');

    fireEvent.click(screen.getByRole('radio', { name: 'Preset parts' }));
    const partsTable = screen.getByRole('table', {
      name: 'Preset parts - Default',
    });
    const primaryRow = rowHeadersByRole(partsTable)
      .get('primaryBg')
      ?.closest('tr');
    if (!primaryRow) throw new Error('Missing primaryBg row');
    fireEvent.click(
      within(primaryRow).getByRole('button', {
        name: 'Copy Dart: theme.presetTokens.resolveParts(theme.colors).primaryBg',
      })
    );
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(5));
    expect(writeText).toHaveBeenNthCalledWith(
      5,
      'theme.presetTokens.resolveParts(theme.colors).primaryBg'
    );
  });
});

describe('ColorRoleTable translucency', () => {
  it('renders a checkerboard on scrim and transparent swatches only', () => {
    render(<ColorRoleTable />);
    const headers = rowHeadersByRole(
      screen.getByRole('table', { name: 'Lowest paired contrast' })
    );
    expect(
      headers
        .get('scrim')
        ?.closest('tr')
        ?.querySelectorAll('[style*="linear-gradient"]')
    ).toHaveLength(2);
    expect(
      headers
        .get('canvas')
        ?.closest('tr')
        ?.querySelectorAll('[style*="linear-gradient"]')
    ).toHaveLength(0);
    fireEvent.click(screen.getByRole('radio', { name: 'Preset parts' }));
    const partsTable = screen.getByRole('table', {
      name: 'Preset parts - Default',
    });
    expect(
      rowHeadersByRole(partsTable)
        .get('secondaryBg')
        ?.closest('tr')
        ?.querySelectorAll('[style*="linear-gradient"]')
    ).toHaveLength(2);
    const defaultShadowRow = rowHeadersByRole(partsTable)
      .get('shadowColor')
      ?.closest('tr');
    const alphaSwatches = defaultShadowRow?.querySelectorAll(
      '[style*="linear-gradient"]'
    );
    expect(alphaSwatches).toHaveLength(1);
    expect(alphaSwatches?.[0]).toHaveClass('border-border-control');
    const primaryBgRow = rowHeadersByRole(partsTable)
      .get('primaryBg')
      ?.closest('tr');
    const opaqueSwatch = primaryBgRow?.querySelector(
      'span[aria-hidden="true"]'
    );
    expect(opaqueSwatch).toHaveClass('border-border-subtle');
  });
});

describe('ColorRoleTable locales', () => {
  it('supports id and cn locale copy and legacy labels override', () => {
    const { rerender } = render(<ColorRoleTable lang="id" />);
    const idCopy = tokenDocsTranslations.id.colors;
    expect(
      screen.getByRole('radio', { name: idCopy.semanticTab })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('searchbox', { name: idCopy.filterLabel })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: idCopy.contrast })
    ).toBeInTheDocument();

    rerender(<ColorRoleTable lang="cn" />);
    const cnCopy = tokenDocsTranslations.cn.colors;
    expect(
      screen.getByRole('radio', { name: cnCopy.partsTab })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: cnCopy.contrast })
    ).toBeInTheDocument();

    rerender(
      <ColorRoleTable
        labels={{
          role: 'CustomRole',
          light: 'CustomLight',
          dark: 'CustomDark',
          contrast: 'CustomContrast',
          noRule: 'CustomNoRule',
        }}
      />
    );
    const custom = screen.getByRole('table', { name: 'CustomContrast' });
    expect(
      within(custom).getByRole('columnheader', { name: 'CustomRole' })
    ).toBeInTheDocument();
    expect(custom).toHaveTextContent('CustomNoRule');
  });
});
