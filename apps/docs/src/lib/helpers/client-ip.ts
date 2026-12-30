const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const IPV6_CHARS_RE = /^[0-9a-fA-F:.]+$/;
const IPV6_GROUP_RE = /^[0-9a-fA-F]{1,4}$/;
const MAX_IP_LENGTH = 45;

function hasControlChar(value: string): boolean {
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0;
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

function isValidIpv4(value: string): boolean {
  if (!IPV4_RE.test(value)) return false;
  for (const part of value.split('.')) {
    if (part.length > 1 && part.startsWith('0')) return false;
    if (Number(part) > 255) return false;
  }
  return true;
}

function countIpv6Groups(segment: string, allowIpv4Tail: boolean): number {
  if (segment.length === 0) return 0;
  const parts = segment.split(':');
  let count = 0;
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] ?? '';
    if (allowIpv4Tail && i === parts.length - 1 && part.includes('.')) {
      if (!isValidIpv4(part)) return -1;
      count += 2;
      continue;
    }
    if (!IPV6_GROUP_RE.test(part)) return -1;
    count += 1;
  }
  return count;
}

function isValidIp(value: string): boolean {
  if (value.length === 0 || value.length > MAX_IP_LENGTH) return false;
  if (isValidIpv4(value)) return true;
  if (!value.includes(':') || !IPV6_CHARS_RE.test(value)) return false;
  const halves = value.split('::');
  if (halves.length > 2) return false;
  const left = countIpv6Groups(halves[0] ?? '', halves.length === 1);
  if (left < 0) return false;
  if (halves.length === 1) return left === 8;
  const right = countIpv6Groups(halves[1] ?? '', true);
  return right >= 0 && left + right < 8;
}

function expandIpv6Side(segment: string): Array<string> {
  if (segment.length === 0) return [];
  const out: Array<string> = [];
  for (const part of segment.split(':')) {
    if (part.includes('.')) {
      const octets = part.split('.').map(Number);
      const hi = (((octets[0] ?? 0) << 8) | (octets[1] ?? 0))
        .toString(16)
        .padStart(4, '0');
      const lo = (((octets[2] ?? 0) << 8) | (octets[3] ?? 0))
        .toString(16)
        .padStart(4, '0');
      out.push(hi, lo);
    } else {
      out.push(part.toLowerCase().padStart(4, '0'));
    }
  }
  return out;
}

function canonicalizeIpv6(value: string): string {
  const halves = value.split('::');
  const left = expandIpv6Side(halves[0] ?? '');
  const right = halves.length === 2 ? expandIpv6Side(halves[1] ?? '') : [];
  const zeros = Array.from(
    { length: Math.max(0, 8 - left.length - right.length) },
    () => '0000'
  );
  return [...left, ...zeros, ...right].join(':');
}

/**
 * Validates and canonicalizes a single IPv4 or IPv6 header candidate.
 * Rejects control characters before trimming and expands IPv6 to 8-group hex.
 */
export function parseCandidateIp(
  raw: string | null | undefined
): string | null {
  if (raw === null || raw === undefined || hasControlChar(raw)) return null;
  const trimmed = raw.trim();
  if (!isValidIp(trimmed)) return null;
  return trimmed.includes(':') ? canonicalizeIpv6(trimmed) : trimmed;
}

/**
 * Extracts and validates a client IP from hosting-edge headers or socket info.
 * Reverse-proxy headers (`x-real-ip`, `x-forwarded-for`) are only trustworthy
 * behind the hosting edge (Vercel); invalid values fall back to `'unknown'`.
 */
export function getClientIp(request: Request): string {
  const directIp =
    'ip' in request && typeof request.ip === 'string' ? request.ip : undefined;
  const fromDirect = parseCandidateIp(directIp);
  if (fromDirect !== null) return fromDirect;

  const fromReal = parseCandidateIp(request.headers.get('x-real-ip'));
  if (fromReal !== null) return fromReal;

  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded !== null) {
    const fromForwarded = parseCandidateIp(forwarded.split(',')[0]);
    if (fromForwarded !== null) return fromForwarded;
  }

  return 'unknown';
}
