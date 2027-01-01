import type { ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SiteFooter } from '@/components/organisms/site-footer';
import {
  InstallOsProvider,
  useInstallOs,
} from '@/components/providers/install-os-provider';
import { GITHUB_URL } from '@/lib/constants/site';

vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: ReactNode;
    href: string | { pathname: string; hash?: string };
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname}${href.hash ? `#${href.hash}` : ''}`
      }
      {...props}
    >
      {children}
    </a>
  ),
}));

function OsSwitchHarness() {
  const { setPlatform } = useInstallOs();
  return (
    <button type="button" onClick={() => setPlatform('windows')}>
      Switch to Windows
    </button>
  );
}

describe('SiteFooter', () => {
  it('renders Landing v3 pitch, synced compact install bar, and 3 columns in English', () => {
    render(<SiteFooter lang="en" />);
    const footer = screen.getByRole('contentinfo', { name: 'Site footer' });

    expect(
      within(footer).getByText(
        'Flutter components you copy, not install. No Material, nothing beyond the SDK.'
      )
    ).toBeInTheDocument();

    const code = footer.querySelector('code');
    expect(code).toHaveClass('font-mono');
    expect(code).toHaveTextContent(
      'curl -fsSL https://justui-dev.vercel.app/install.sh | sh'
    );
    expect(
      within(footer).getByRole('button', { name: 'Copy install command' })
    ).toBeInTheDocument();

    expect(within(footer).getByText('Docs')).toBeInTheDocument();
    expect(within(footer).getByText('Components')).toBeInTheDocument();
    expect(within(footer).getByText('Project')).toBeInTheDocument();
    expect(
      within(footer).queryByText('MIT licensed. Source on GitHub.')
    ).not.toBeInTheDocument();

    expect(
      within(footer).getByRole('link', { name: 'Getting started' })
    ).toHaveAttribute('href', '/en/docs/quick-start');
    expect(
      within(footer).getByRole('link', { name: 'Actions' })
    ).toHaveAttribute('href', '/en/docs/components#runner-actions');
    expect(
      within(footer).getByRole('link', { name: 'GitHub' })
    ).toHaveAttribute('href', GITHUB_URL);
    expect(
      within(footer).getByRole('link', { name: 'License' })
    ).toHaveAttribute('href', `${GITHUB_URL}/blob/main/LICENSE`);
  });

  it('renders Indonesian copy in casual register', () => {
    render(<SiteFooter lang="id" />);
    const footer = screen.getByRole('contentinfo', { name: 'Footer situs' });

    expect(
      within(footer).getByText(
        'Komponen Flutter yang kamu salin, bukan kamu install. Tanpa Material, cukup SDK.'
      )
    ).toBeInTheDocument();
    expect(within(footer).getByRole('link', { name: 'Mulai' })).toHaveAttribute(
      'href',
      '/id/docs/quick-start'
    );
    expect(within(footer).getByRole('link', { name: 'Aksi' })).toHaveAttribute(
      'href',
      '/id/docs/components#runner-actions'
    );
    expect(
      within(footer).getByRole('link', { name: 'Lisensi' })
    ).toBeInTheDocument();
  });

  it('syncs the footer install command when InstallOsProvider changes platform', () => {
    render(
      <InstallOsProvider>
        <OsSwitchHarness />
        <SiteFooter lang="en" />
      </InstallOsProvider>
    );

    const footer = screen.getByRole('contentinfo');
    expect(footer.querySelector('code')).toHaveTextContent(
      'curl -fsSL https://justui-dev.vercel.app/install.sh | sh'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Windows' }));
    expect(footer.querySelector('code')).toHaveTextContent(
      'irm https://justui-dev.vercel.app/install.ps1 | iex'
    );
  });
});
