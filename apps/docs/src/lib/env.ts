import { z } from 'zod/mini';

// Check the input before URL parsing can trim it or normalize a path away.
const siteUrlSchema = z.pipe(
  z
    .string()
    .check(z.regex(/^https?:\/\/(?:[a-z\d.-]+|\[[a-f\d:.]+\])(?::\d+)?\/?$/i)),
  z.url()
);
const dnsLabel = /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/;

function isValidHostname(hostname: string): boolean {
  if (hostname.startsWith('[')) return true; // URL has validated the IPv6 address.
  const name = hostname.replace(/\.$/, '');
  return (
    name.length <= 253 && name.split('.').every((label) => dnsLabel.test(label))
  );
}

/** Environment values used by the docs application. */
export const env = {
  get NODE_ENV(): 'development' | 'production' | 'test' {
    const val = process.env.NODE_ENV;
    if (val === 'production' || val === 'test') {
      return val;
    }
    return 'development';
  },
  get NEXT_PUBLIC_SITE_URL(): string | undefined {
    const value = process.env.NEXT_PUBLIC_SITE_URL;
    if (value === undefined) return undefined;
    const result = siteUrlSchema.safeParse(value);
    if (result.success) {
      const url = new URL(result.data);
      if (isValidHostname(url.hostname)) return url.origin;
    }
    throw new Error('NEXT_PUBLIC_SITE_URL must be an absolute HTTP(S) origin.');
  },
};
