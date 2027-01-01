import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '@/lib/env';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('NEXT_PUBLIC_SITE_URL', () => {
  it('uses the default site URL when the override is absent', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', undefined);
    vi.resetModules();

    expect(env.NEXT_PUBLIC_SITE_URL).toBeUndefined();
    const { SITE_URL } = await import('@/lib/constants/site');
    expect(SITE_URL).toBe('https://justui-dev.vercel.app');
  });

  it.each([
    ['https://docs.example', 'https://docs.example'],
    ['HTTPS://Docs.Example:443/', 'https://docs.example'],
    ['https://docs.example:8443/', 'https://docs.example:8443'],
    ['http://localhost:3000/', 'http://localhost:3000'],
    ['http://127.0.0.1:3000/', 'http://127.0.0.1:3000'],
    ['http://[::1]:3000/', 'http://[::1]:3000'],
  ])('canonicalizes %s to %s', (override, expected) => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', override);
    expect(env.NEXT_PUBLIC_SITE_URL).toBe(expected);
  });

  it.each([
    '',
    'docs.example',
    'ftp://docs.example',
    'https://docs.example/docs',
    'https://docs.example//',
    'https://docs.example/?',
    'https://docs.example/#',
    'https://reader@docs.example',
    'https://docs.example:65536',
    'https://-docs.example',
    'https://docs..example',
    ' https://docs.example',
    'https://docs.example\n',
  ])(
    'rejects an invalid override (%j) with a value-free diagnostic',
    (value) => {
      vi.stubEnv('NEXT_PUBLIC_SITE_URL', value);
      expect(() => env.NEXT_PUBLIC_SITE_URL).toThrow(
        /^NEXT_PUBLIC_SITE_URL must be an absolute HTTP\(S\) origin\.$/
      );
    }
  );

  it('uses a single canonical origin for crawler and installation URLs', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'HTTPS://Docs.Example:8443/');
    vi.resetModules();

    const [{ SITE_URL }, { INSTALL_COMMANDS }, { default: robots }] =
      await Promise.all([
        import('@/lib/constants/site'),
        import('@/lib/constants/install-commands'),
        import('@/app/robots'),
      ]);

    expect(SITE_URL).toBe('https://docs.example:8443');
    expect(INSTALL_COMMANDS.unix).toBe(
      'curl -fsSL https://docs.example:8443/install.sh | sh'
    );
    expect(INSTALL_COMMANDS.windows).toBe(
      'irm https://docs.example:8443/install.ps1 | iex'
    );
    expect(robots().sitemap).toBe('https://docs.example:8443/sitemap.xml');
  });
});

describe('NODE_ENV', () => {
  it.each([
    ['production', 'production'],
    ['test', 'test'],
    ['development', 'development'],
    ['unrecognized', 'development'],
    [undefined, 'development'],
  ])('keeps the existing runtime mode for %j', (value, expected) => {
    vi.stubEnv('NODE_ENV', value);
    expect(env.NODE_ENV).toBe(expected);
  });
});
