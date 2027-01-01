'use client';

// Client leaf: renders quick links, compact table rows, and safe highlighted search hits.
import { Fragment } from 'react';
import { ChevronRight, Hash, Table2 } from 'lucide-react';
import type { SearchResultTable } from 'fumadocs-core/search/client';
import {
  SearchDialogListItem,
  useSearch,
  type SearchItemType,
} from 'fumadocs-ui/components/dialog/search';
import type { SearchDictionary } from '@/lib/constants/search-translations';
import { formatMessage } from '@/lib/helpers/format-message';
import {
  getMatchedHintTerm,
  remapSpansForDisplay,
  sliceHighlightSegments,
  stripInlineMd,
} from '@/lib/helpers/search-highlight';
import type { SearchHitMeta } from '@/lib/helpers/use-docs-search';

export { stripInlineMd } from '@/lib/helpers/search-highlight';

export const ACTIVE_ROW_CLASS =
  'rounded-(--just-radius-md) text-secondary aria-selected:bg-hover aria-selected:text-foreground transition-colors duration-150 motion-reduce:transition-none';
const MARK_CLS =
  'text-foreground bg-(--just-selection) underline decoration-1 underline-offset-2';

/** Extracts `[primaryCell, remainingCellsSummary]` from a Markdown table row result. */
export function summarizeTableRow(item: SearchItemType): [string, string] {
  if (!('content' in item) || typeof item.content !== 'string') return ['', ''];
  const lines = item.content
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !/^[|\s:-]+$/.test(l));
  const last = lines.at(-1) ?? '';
  const cells = last.split('|').map(stripInlineMd).filter(Boolean);
  return [cells[0] ?? last, cells.slice(1).join(' - ')];
}

function readBreadcrumbs(item: SearchItemType): string[] {
  if (item.type === 'action' || !item.breadcrumbs) return [];
  return item.breadcrumbs.flatMap((c) => (typeof c === 'string' ? [c] : []));
}

function hl(text: string, raw: string, meta?: SearchHitMeta): React.ReactNode {
  const spans = remapSpansForDisplay(
    raw,
    text,
    meta?.matchSpans,
    meta?.matchedTerms
  );
  return sliceHighlightSegments(text, spans).map((s, i) =>
    s.highlight ? (
      <mark key={i} className={MARK_CLS}>
        {s.text}
      </mark>
    ) : (
      <Fragment key={i}>{s.text}</Fragment>
    )
  );
}

function RowCrumbs(p: { crumbs: readonly string[]; indent: string }) {
  if (p.crumbs.length === 0) return null;
  const cls =
    'text-tertiary flex max-w-full min-w-0 items-center truncate text-xs';
  return (
    <div className={p.indent ? `${cls} ${p.indent}` : cls}>
      {p.crumbs.map((c, i) => (
        <Fragment key={`${c}-${i}`}>
          {i > 0 && (
            <ChevronRight
              className="size-3.5 shrink-0 rtl:rotate-180"
              aria-hidden="true"
            />
          )}
          <span className="truncate">{c}</span>
        </Fragment>
      ))}
    </div>
  );
}

interface HitBodyProps {
  item: SearchItemType;
  meta?: SearchHitMeta;
  copy?: SearchDictionary;
  correctedQuery?: string | null;
  tableRow?: boolean;
}

function SearchHitBody(p: HitBodyProps) {
  const { query } = useSearch();
  if (p.item.type === 'action') return null;
  const content = typeof p.item.content === 'string' ? p.item.content : '';
  const raw = p.meta?.rawContent ?? content;
  const hint = p.copy
    ? getMatchedHintTerm(
        query,
        p.meta?.matchedTerms,
        p.meta?.tier,
        p.correctedQuery
      )
    : null;
  const rowIndent = !p.tableRow && p.item.type !== 'page' ? 'ps-4' : '';
  const hintIndent = p.tableRow
    ? 'ps-6'
    : p.item.type === 'heading'
      ? 'ps-10'
      : rowIndent;
  const tone =
    p.item.type === 'text'
      ? 'text-secondary font-normal'
      : 'text-foreground font-medium';
  const [primary, secondary] = p.tableRow
    ? summarizeTableRow(p.item)
    : [stripInlineMd(content), ''];
  return (
    <div className={p.tableRow ? 'flex min-w-0 flex-col gap-0.5' : undefined}>
      <RowCrumbs crumbs={readBreadcrumbs(p.item)} indent={rowIndent} />
      {rowIndent && (
        <div
          role="none"
          className="bg-border-subtle absolute inset-y-0 inset-s-3 w-px"
        />
      )}
      {p.tableRow ? (
        <div className="flex min-w-0 items-start gap-2">
          <Table2
            className="text-tertiary mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="text-foreground truncate text-sm font-medium">
              {hl(primary, raw, p.meta)}
            </div>
            {secondary && (
              <div className="text-secondary line-clamp-2 text-xs">
                {hl(secondary, raw, p.meta)}
              </div>
            )}
          </div>
        </div>
      ) : p.item.type === 'heading' ? (
        <div className={`flex min-w-0 items-start gap-2 ps-4 text-sm ${tone}`}>
          <Hash
            className="text-tertiary mt-0.5 size-4 shrink-0"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">{hl(primary, raw, p.meta)}</div>
        </div>
      ) : (
        <div className={`min-w-0 text-sm ${rowIndent} ${tone}`}>
          {hl(primary, raw, p.meta)}
        </div>
      )}
      {hint !== null && p.copy && (
        <div className={`text-tertiary mt-0.5 text-xs ${hintIndent}`}>
          {formatMessage(p.copy.actions.matchedLabel, { term: hint })}
        </div>
      )}
    </div>
  );
}

export function SearchListRow(p: {
  item: SearchItemType;
  table?: SearchResultTable;
  onClick: () => void;
  itemMeta?: ReadonlyMap<string, SearchHitMeta>;
  copy?: SearchDictionary;
  correctedQuery?: string | null;
}) {
  const hitMeta = p.itemMeta?.get(p.item.id);
  const cls = p.table
    ? `px-2.5 py-1.5 text-sm not-first:border-t-0 ${ACTIVE_ROW_CLASS}`
    : ACTIVE_ROW_CLASS;
  return (
    <SearchDialogListItem
      item={p.item}
      table={p.table}
      onClick={p.onClick}
      className={cls}
    >
      {p.item.type === 'action' ? undefined : (
        <SearchHitBody
          item={p.item}
          meta={hitMeta}
          copy={p.copy}
          correctedQuery={p.correctedQuery}
          tableRow={p.table !== undefined}
        />
      )}
    </SearchDialogListItem>
  );
}
