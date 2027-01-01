import { describe, expect, it, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

vi.mock('@/lib/constants/source', () => ({
  source: {
    getPages: () => [
      {
        locale: 'en',
        url: '/en/docs/components/button',
        data: {
          title: 'Button',
          description: 'Action button',
          structuredData: { headings: [], contents: [] },
        },
      },
    ],
  },
}));

import nextConfig from '../next.config';
import type { GET as SearchGet } from '@/app/api/search/route';
import type { NextRequest } from 'next/server';
import { buildCustomRoute } from 'next/dist/lib/build-custom-route';

function createSearchRequest(
  urlStr: string,
  headers?: Record<string, string>
): NextRequest {
  const url = new URL(urlStr);
  const req = new Request(urlStr, {
    headers: headers ? new Headers(headers) : undefined,
  });
  (req as unknown as { nextUrl: URL }).nextUrl = url;
  return req as unknown as NextRequest;
}

interface HeaderRule {
  source: string;
  headers: Array<{ key: string; value: string }>;
}

/** Loads all header rules configured in next.config.ts for production. */
async function productionHeaderRules(): Promise<Array<HeaderRule>> {
  const resolvedConfig =
    typeof nextConfig === 'function'
      ? await (
          nextConfig as (
            phase: string,
            context: { defaultConfig: unknown }
          ) => Promise<{ headers?: () => Promise<Array<unknown>> }>
        )('phase-production-build', { defaultConfig: {} })
      : nextConfig;

  expect(resolvedConfig).toBeDefined();
  expect(typeof resolvedConfig.headers).toBe('function');

  return (await resolvedConfig.headers!()) as Array<HeaderRule>;
}

/** Resolves all headers sent for a given pathname in production. */
async function headersForPath(pathname: string): Promise<Map<string, string>> {
  const rules = await productionHeaderRules();
  const headerMap = new Map<string, string>();
  for (const rule of rules) {
    const compiled = buildCustomRoute('header', rule);
    if (new RegExp(compiled.regex).test(pathname)) {
      for (const item of rule.headers) {
        headerMap.set(item.key, item.value);
      }
    }
  }
  return headerMap;
}

/** The headers next.config.ts sends on every route, by name. */
async function productionHeaders(): Promise<Map<string, string>> {
  const headersList = await productionHeaderRules();

  const rootRule = headersList.find((entry) => entry.source === '/(.*)');
  expect(rootRule).toBeDefined();

  const headerMap = new Map<string, string>();
  for (const item of rootRule!.headers) {
    headerMap.set(item.key, item.value);
  }
  return headerMap;
}

/** The CSP split into its directives and their sources. */
function cspDirectives(csp: string): Map<string, Array<string>> {
  const directives = new Map<string, Array<string>>();
  for (const rawDirective of csp.split(';')) {
    const trimmed = rawDirective.trim();
    if (!trimmed) {
      continue;
    }
    const parts = trimmed.split(/\s+/);
    const name = parts[0]!.toLowerCase();
    if (directives.has(name)) {
      throw new Error(`Duplicate CSP directive: ${name}`);
    }
    directives.set(name, parts.slice(1));
  }
  return directives;
}

describe('security headers and CSP baseline', () => {
  it('rejects duplicate CSP directive names before values can be overwritten', () => {
    expect(() =>
      cspDirectives("default-src 'self'; DEFAULT-SRC 'self';")
    ).toThrow('Duplicate CSP directive: default-src');
  });

  it('locks all required production security headers', async () => {
    const headerMap = await productionHeaders();

    // Required security headers
    expect(headerMap.get('X-Content-Type-Options')).toBe('nosniff');
    expect(headerMap.get('X-Frame-Options')).toBe('SAMEORIGIN');
    expect(headerMap.get('X-DNS-Prefetch-Control')).toBe('on');
    expect(headerMap.get('Referrer-Policy')).toBe(
      'strict-origin-when-cross-origin'
    );
    expect(headerMap.get('Permissions-Policy')).toBe(
      'geolocation=(), microphone=(), camera=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=()'
    );
    expect(headerMap.get('Cross-Origin-Embedder-Policy')).toBe(
      'credentialless'
    );
    expect(headerMap.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    expect(headerMap.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
    expect(headerMap.get('X-Permitted-Cross-Domain-Policies')).toBe('none');
    expect(headerMap.get('Strict-Transport-Security')).toBe(
      'max-age=31536000; includeSubDomains; preload'
    );
  });

  it('locks the CSP directives', async () => {
    const headerMap = await productionHeaders();
    // CSP directive validation
    const csp = headerMap.get('Content-Security-Policy');
    expect(csp).toBeDefined();
    const directives = cspDirectives(csp!);
    expect([...directives.keys()].sort()).toEqual([
      'base-uri',
      'connect-src',
      'default-src',
      'font-src',
      'form-action',
      'frame-ancestors',
      'frame-src',
      'img-src',
      'object-src',
      'script-src',
      'style-src',
      'upgrade-insecure-requests',
      'worker-src',
    ]);
    expect(directives.get('upgrade-insecure-requests')).toEqual([]);

    expect(directives.get('default-src')).toEqual(["'self'"]);
    expect(directives.get('object-src')).toEqual(["'none'"]);
    expect(directives.get('base-uri')).toEqual(["'self'"]);
    expect(directives.get('form-action')).toEqual(["'self'"]);
    expect(directives.get('frame-ancestors')).toEqual(["'self'"]);
    expect(directives.get('frame-src')).toEqual(["'self'"]);
    // Multi-threaded skwasm (the Flutter bridge) starts its workers from
    // blob: URLs; nothing else may be a worker source.
    expect(directives.get('worker-src')).toEqual(["'self'", 'blob:']);

    expect(directives.get('script-src')).toEqual([
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
      'https://va.vercel-scripts.com',
    ]);
    expect(directives.get('style-src')).toEqual(["'self'", "'unsafe-inline'"]);
    expect(directives.get('img-src')).toEqual([
      "'self'",
      'blob:',
      'data:',
      'https://github.com',
      'https://raw.githubusercontent.com',
      'https://avatars.githubusercontent.com',
      'https://opengraph.githubassets.com',
    ]);
    expect(directives.get('font-src')).toEqual(["'self'", 'data:']);
    expect(directives.get('connect-src')).toEqual([
      "'self'",
      'https://vitals.vercel-insights.com',
    ]);
  });
});

describe('Flutter asset Cache-Control headers', () => {
  it('splits Cache-Control cleanly between hashed and unhashed /flutter/* paths', async () => {
    for (const hashed of [
      '/flutter/main.dart.19a4ccc8.wasm',
      '/flutter/main.dart.2c5cde3a.mjs',
      '/flutter/canvaskit/a1b2c3d4/skwasm.wasm',
      '/flutter/canvaskit/a1b2c3d4/skwasm.js',
      '/flutter/assets/FontManifest.a5521d6c.json',
      '/flutter/assets/AssetManifest.bin.4a953295.json',
      '/flutter/assets/assets/fonts/IBMPlexMono-Medium.98fbd727.ttf',
      '/flutter/assets/NOTICES.5872c81f',
    ]) {
      const headers = await headersForPath(hashed);
      expect(headers.get('Cache-Control')).toBe(
        'public, max-age=31536000, immutable'
      );
      expect(headers.get('Content-Security-Policy')).toBeDefined();
      expect(headers.get('Cross-Origin-Embedder-Policy')).toBe(
        'credentialless'
      );
    }

    for (const unhashed of [
      '/flutter/flutter_bootstrap.js',
      '/flutter/assets/FontManifest.json',
      '/flutter/assets/NOTICES',
      '/flutter/canvaskit/skwasm.wasm',
      '/flutter/canvaskit/skwasm.js',
    ]) {
      const headers = await headersForPath(unhashed);
      expect(headers.get('Cache-Control')).toBe(
        'public, max-age=0, must-revalidate'
      );
      expect(headers.get('Content-Security-Policy')).toBeDefined();
      expect(headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
    }

    for (const outsideAssetCache of [
      '/flutter/main.dart.wasm',
      '/flutter/assets.12345678.json',
    ]) {
      const headers = await headersForPath(outsideAssetCache);
      expect(headers.get('Cache-Control')).toBeUndefined();
    }
  });
});

describe('security.txt RFC 9116 validation', () => {
  it('validates syntax and asserts expiration is at least 30 days away', () => {
    const securityTxtPath = path.resolve(
      __dirname,
      '../public/.well-known/security.txt'
    );
    const content = readFileSync(securityTxtPath, 'utf-8');

    // Ascii purity check
    const isAscii = Buffer.from(content).every((byte) => byte <= 127);
    expect(isAscii).toBe(true);

    const lines = content
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const fields = new Map<string, string>();
    for (const line of lines) {
      const colonIndex = line.indexOf(':');
      expect(colonIndex).toBeGreaterThan(0);
      const key = line.slice(0, colonIndex).trim();
      const val = line.slice(colonIndex + 1).trim();
      fields.set(key, val);
    }

    const contact = fields.get('Contact');
    expect(contact).toBeDefined();
    expect(
      contact!.startsWith(
        'https://github.com/infinitedim/justui/security/advisories/new'
      )
    ).toBe(true);

    const expiresStr = fields.get('Expires');
    expect(expiresStr).toBeDefined();
    const expiresDate = new Date(expiresStr!);
    expect(Number.isNaN(expiresDate.getTime())).toBe(false);

    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
    const oneYearMs = 366 * 24 * 60 * 60 * 1000;
    const remainingMs = expiresDate.getTime() - Date.now();
    expect(remainingMs).toBeGreaterThan(thirtyDaysMs);
    expect(remainingMs).toBeLessThanOrEqual(oneYearMs);

    expect(fields.get('Preferred-Languages')).toBe('en, id');
    expect(fields.get('Canonical')).toBe(
      'https://justui-dev.vercel.app/.well-known/security.txt'
    );
    expect(fields.get('Policy')).toBe(
      'https://github.com/infinitedim/justui/blob/main/SECURITY.md'
    );
  });
});

it('search route exports only Next.js route handlers and segment configuration', async () => {
  const route = await import('@/app/api/search/route');
  expect(Object.keys(route).sort()).toEqual(['GET', 'dynamic']);
});

describe('search API route security (/api/search)', () => {
  let searchGet: typeof SearchGet;

  beforeEach(async () => {
    vi.resetModules();
    ({ GET: searchGet } = await import('@/app/api/search/route'));
  });

  it('returns status 400 when query length exceeds 400 characters', async () => {
    const longQuery = 'a'.repeat(401);
    const req = createSearchRequest(
      `https://justui-dev.vercel.app/api/search?query=${longQuery}`
    );
    const res = await searchGet(req);
    expect(res.status).toBe(400);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(res.headers.get('Cache-Control')).not.toContain('s-maxage');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const data = (await res.json()) as { error: string };
    expect(data.error).toBe('Query length exceeds 400 characters');
  });

  it('returns status 200 and retains CDN cache headers for valid query', async () => {
    const req = createSearchRequest(
      'https://justui-dev.vercel.app/api/search?query=button'
    );
    const res = await searchGet(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('application/json');
    expect(res.headers.get('Cache-Control')).toBe(
      'public, s-maxage=60, stale-while-revalidate=300'
    );
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('triggers status 429 when rate limit threshold is exceeded', async () => {
    const testIp = '198.51.100.42';

    // 60 requests should pass
    for (let i = 0; i < 60; i++) {
      const req = createSearchRequest(
        'https://justui-dev.vercel.app/api/search?query=button',
        { 'x-forwarded-for': testIp }
      );
      const res = await searchGet(req);
      expect(res.status).toBe(200);
    }

    // 61st request should be rate-limited
    const blockedReq = createSearchRequest(
      'https://justui-dev.vercel.app/api/search?query=button',
      { 'x-forwarded-for': testIp }
    );
    const blockedRes = await searchGet(blockedReq);
    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get('Content-Type')).toContain(
      'application/json'
    );
    expect(blockedRes.headers.get('Cache-Control')).toBe('no-store');
    expect(blockedRes.headers.get('Cache-Control')).not.toContain('s-maxage');
    expect(blockedRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(blockedRes.headers.get('Retry-After')).toBeDefined();

    const retryAfter = Number(blockedRes.headers.get('Retry-After'));
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);

    const body = (await blockedRes.json()) as { error: string };
    expect(body.error).toBe('Too many requests');
  });

  it('allows requests again after the rate limit window expires', async () => {
    const request = createSearchRequest(
      'https://justui-dev.vercel.app/api/search?query=button',
      { 'x-forwarded-for': '198.51.100.99' }
    );

    for (let i = 0; i < 60; i++) {
      await searchGet(request);
    }

    const blockedRes = await searchGet(request);
    expect(blockedRes.status).toBe(429);

    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    try {
      const allowedRes = await searchGet(request);
      expect(allowedRes.status).toBe(200);
    } finally {
      now.mockRestore();
    }
  });
});

describe('/api/search URL and IP validation hardening', () => {
  let searchGet: typeof SearchGet;

  beforeEach(async () => {
    vi.resetModules();
    ({ GET: searchGet } = await import('@/app/api/search/route'));
  });

  it('rejects malformed request URLs and unknown params with 400 and no-store', async () => {
    const malformedReq = {
      url: 'not-a-valid-url',
      headers: new Headers(),
    } as unknown as NextRequest;
    const malformedRes = await searchGet(malformedReq);
    expect(malformedRes.status).toBe(400);
    expect(malformedRes.headers.get('Content-Type')).toContain(
      'application/json'
    );
    expect(malformedRes.headers.get('Cache-Control')).toBe('no-store');
    expect(malformedRes.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const unknownRes = await searchGet(
      createSearchRequest(
        'https://justui-dev.vercel.app/api/search?query=button&foo=bar'
      )
    );
    expect(unknownRes.status).toBe(400);
    expect(unknownRes.headers.get('Cache-Control')).toBe('no-store');
    expect(unknownRes.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(await unknownRes.json()).toEqual({
      error: 'Unknown query parameter',
    });

    for (const key of ['<script>', '__proto__', 'constructor']) {
      const res = await searchGet(
        createSearchRequest(
          `https://justui-dev.vercel.app/api/search?query=button&${encodeURIComponent(key)}=1`
        )
      );
      expect(res.status, key).toBe(400);
      expect(await res.json(), key).toEqual({
        error: 'Unknown query parameter',
      });
    }
  });

  it('falls back invalid IP headers to shared unknown bucket and normalizes IPv6 casing', async () => {
    const garbageHeaders = [
      'not-an-ip',
      '999.999.999.999',
      '198.51.100.1;drop',
      'a'.repeat(64),
    ];
    for (let i = 0; i < 59; i++) {
      const spoofed = garbageHeaders[i % garbageHeaders.length]!;
      const res = await searchGet(
        createSearchRequest('https://justui-dev.vercel.app/api/search', {
          'x-forwarded-for': spoofed,
        })
      );
      expect(res.status).toBe(200);
    }
    const rawNewlineReq = {
      url: 'https://justui-dev.vercel.app/api/search',
      headers: {
        get: (name: string) =>
          name.toLowerCase() === 'x-forwarded-for' ? '1.2.3.4\n' : null,
      },
    } as unknown as NextRequest;
    expect((await searchGet(rawNewlineReq)).status).toBe(200);
    const blockedUnknown = await searchGet(
      createSearchRequest('https://justui-dev.vercel.app/api/search', {
        'x-real-ip': '::g',
      })
    );
    expect(blockedUnknown.status).toBe(429);
  });
});

describe('/api/search IPv6 canonicalization', () => {
  let searchGet: typeof SearchGet;

  beforeEach(async () => {
    vi.resetModules();
    ({ GET: searchGet } = await import('@/app/api/search/route'));
  });

  it('collapses equivalent IPv6 encodings into one rate-limit bucket', async () => {
    const ipv6Forms = [
      '2001:DB8::1',
      '2001:0db8::1',
      '2001:db8:0::1',
      '2001:db8:0:0:0:0:0:1',
    ];
    for (let i = 0; i < 60; i++) {
      const ip = ipv6Forms[i % ipv6Forms.length]!;
      const res = await searchGet(
        createSearchRequest('https://justui-dev.vercel.app/api/search', {
          'x-forwarded-for': ip,
        })
      );
      expect(res.status).toBe(200);
    }
    const blockedIpv6 = await searchGet(
      createSearchRequest('https://justui-dev.vercel.app/api/search', {
        'x-forwarded-for': '2001:0db8:0000:0000:0000:0000:0000:0001',
      })
    );
    expect(blockedIpv6.status).toBe(429);
  });
});

describe('/api/search IPv4-mapped IPv6 canonicalization', () => {
  let searchGet: typeof SearchGet;

  beforeEach(async () => {
    vi.resetModules();
    ({ GET: searchGet } = await import('@/app/api/search/route'));
  });

  it('maps IPv4-mapped IPv6 encodings into one rate-limit bucket', async () => {
    for (let i = 0; i < 60; i++) {
      const ip = i % 2 === 0 ? '::ffff:192.0.2.1' : '0:0:0:0:0:ffff:c000:0201';
      const res = await searchGet(
        createSearchRequest('https://justui-dev.vercel.app/api/search', {
          'x-forwarded-for': ip,
        })
      );
      expect(res.status).toBe(200);
    }
    const blockedMapped = await searchGet(
      createSearchRequest('https://justui-dev.vercel.app/api/search', {
        'x-forwarded-for': '::FFFF:c000:201',
      })
    );
    expect(blockedMapped.status).toBe(429);
  });
});

describe('/api/search LRU eviction', () => {
  let searchGet: typeof SearchGet;

  beforeEach(async () => {
    vi.resetModules();
    ({ GET: searchGet } = await import('@/app/api/search/route'));
  });

  it('refreshes active IPs with LRU ordering when the store is full', async () => {
    const activeIp = '203.0.113.10';
    const hit = (ip: string) =>
      searchGet(
        createSearchRequest('https://justui-dev.vercel.app/api/search', {
          'x-forwarded-for': ip,
        })
      );
    for (let i = 0; i < 59; i++) {
      expect((await hit(activeIp)).status).toBe(200);
    }
    for (let i = 0; i < 4999; i++) {
      const third = Math.floor(i / 250);
      const fourth = (i % 250) + 1;
      expect((await hit(`10.0.${third}.${fourth}`)).status).toBe(200);
    }
    expect((await hit(activeIp)).status).toBe(200);
    expect((await hit('198.51.100.200')).status).toBe(200);
    expect((await hit(activeIp)).status).toBe(429);
  });
});
