'use client';

// Client leaf: provides live slug/group filtering context for the components catalog.
import { createContext, useContext, useState, type ReactNode } from 'react';
import type { PartGroupId } from '@/lib/types';

export interface FilterGroupSummary {
  id: PartGroupId;
  letter: string;
  name: string;
  slugs: readonly string[];
}

export interface PartsFilterState {
  query: string;
  normalized: string;
  setQuery: (next: string) => void;
  groups: readonly FilterGroupSummary[];
}

const PartsFilterContext = createContext<PartsFilterState | null>(null);

export function usePartsFilter(): PartsFilterState | null {
  return useContext(PartsFilterContext);
}

export function matchesPartQuery(
  slug: string,
  groupName: string,
  normalized: string
): boolean {
  if (normalized.length === 0) return true;
  const hay = `${slug} ${slug.replace(/-/g, ' ')} ${groupName}`.toLowerCase();
  return hay.includes(normalized);
}

export function countGroupMatches(
  group: FilterGroupSummary,
  normalized: string
): number {
  if (normalized.length === 0) return group.slugs.length;
  return group.slugs.filter((slug) =>
    matchesPartQuery(slug, group.name, normalized)
  ).length;
}

export function PartsFilterProvider({
  groups,
  children,
}: {
  groups: readonly FilterGroupSummary[];
  children: ReactNode;
}) {
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLowerCase();

  return (
    <PartsFilterContext.Provider
      value={{ query, normalized, setQuery, groups }}
    >
      {children}
    </PartsFilterContext.Provider>
  );
}

export function FilterableRunner({
  id,
  ariaLabelledBy,
  groupName,
  slugs,
  children,
}: {
  id: string;
  ariaLabelledBy: string;
  groupName: string;
  slugs: readonly string[];
  children: ReactNode;
}) {
  const ctx = usePartsFilter();
  const hidden =
    ctx !== null &&
    ctx.normalized.length > 0 &&
    !slugs.some((slug) => matchesPartQuery(slug, groupName, ctx.normalized));

  return (
    <section
      id={id}
      aria-labelledby={ariaLabelledBy}
      hidden={hidden}
      className="relative scroll-mt-20 pb-4"
    >
      {children}
    </section>
  );
}

export function FilterablePartCell({
  slug,
  groupName,
  className,
  children,
}: {
  slug: string;
  groupName: string;
  className: string;
  children: ReactNode;
}) {
  const ctx = usePartsFilter();
  const hidden =
    ctx !== null &&
    ctx.normalized.length > 0 &&
    !matchesPartQuery(slug, groupName, ctx.normalized);

  return (
    <li hidden={hidden} className={className}>
      {children}
    </li>
  );
}
