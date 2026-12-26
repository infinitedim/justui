import { GENERATED_COMPONENTS } from '@/lib/components.generated';

const COMPONENT_SLUGS: ReadonlySet<string> = new Set(
  GENERATED_COMPONENTS.map((component) => component.slug)
);

const COMPONENT_PATH_PATTERN =
  /^(?:\/[a-z]{2})?\/docs\/components\/([a-z0-9-]+)\/?$/;

/**
 * Extracts a whitelisted component slug from a docs URL path, stripping any
 * query string or hash fragment first. Returns `null` if unknown or invalid.
 */
export function resolveComponentSlug(url: string): string | null {
  const suffixIndex = url.search(/[?#]/);
  const pathname = suffixIndex === -1 ? url : url.slice(0, suffixIndex);
  const match = COMPONENT_PATH_PATTERN.exec(pathname);
  const slug = match?.[1];
  if (slug === undefined || !COMPONENT_SLUGS.has(slug)) {
    return null;
  }
  return slug;
}

/**
 * Returns the `justui add <slug>` CLI command for a whitelisted component URL,
 * or `null` when the URL does not refer to a known registry component.
 */
export function resolveComponentCliCommand(url: string): string | null {
  const slug = resolveComponentSlug(url);
  return slug === null ? null : `justui add ${slug}`;
}
