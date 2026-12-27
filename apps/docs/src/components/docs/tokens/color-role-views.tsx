import { TokenChip, TokenValue } from './color-token-value';
import type { CopyCfg, TokenGroup } from './color-role-parts';

const MODES = ['light', 'dark'] as const;
const GROUP_CLS =
  'text-secondary text-xs font-semibold tracking-wider uppercase';
const DART_CLS = 'border-border-subtle border px-2 py-0.5 text-xs';

interface TableViewProps {
  groups: Array<TokenGroup>;
  meta: {
    region: string;
    caption: string;
    cols: readonly [string, string, string];
  };
  copy: CopyCfg;
}

export function TokenTable({ groups, meta, copy }: TableViewProps) {
  return (
    <div
      role="region"
      aria-label={meta.region}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- Keyboard users must be able to scroll the table on narrow screens.
      tabIndex={0}
      className="border-border-subtle overflow-x-auto rounded-(--just-radius-md) border max-sm:hidden"
    >
      <table className="bg-card w-full border-collapse text-sm">
        <caption className="sr-only">{meta.caption}</caption>
        <thead className="bg-sunken sticky top-0 z-10">
          <tr className="border-border-subtle border-b">
            {meta.cols.map((col) => (
              <th
                key={col}
                scope="col"
                className="px-3 py-2 text-left font-medium"
              >
                {col}
              </th>
            ))}
            <th scope="col" className="px-3 py-2 text-left font-medium">
              <span className="sr-only">{copy.copyDart}</span>
            </th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.id}>
            {g.label ? (
              <tr className="bg-sunken border-border-subtle border-b">
                <td colSpan={4} className={`${GROUP_CLS} px-3 py-1.5`}>
                  {g.label}
                </td>
              </tr>
            ) : null}
            {g.entries.map((e) => (
              <tr
                key={e.id}
                className="border-border-subtle border-b last:border-b-0"
              >
                <th
                  scope="row"
                  className="px-3 py-2 text-left font-normal whitespace-nowrap"
                >
                  <TokenChip
                    value={e.id}
                    text={e.id}
                    label={copy.copyRole}
                    copy={copy}
                  />
                </th>
                {MODES.map((m) => (
                  <td key={m} className="px-3 py-2">
                    <TokenValue
                      color={e[m]}
                      meta={m === 'light' ? e.lightMeta : e.darkMeta}
                      copy={copy}
                    />
                  </td>
                ))}
                <td className="px-3 py-2 text-right">
                  <TokenChip
                    value={e.dart}
                    text="Dart"
                    label={copy.copyDart}
                    copy={copy}
                    cls={DART_CLS}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}

export function TokenCards({ groups, meta, copy }: TableViewProps) {
  return (
    <div className="space-y-4 sm:hidden">
      {groups.map((g) => (
        <section key={g.id} aria-label={g.label}>
          {g.label ? <h3 className={`${GROUP_CLS} mb-2`}>{g.label}</h3> : null}
          <ul className="space-y-2">
            {g.entries.map((e) => (
              <li
                key={e.id}
                className="bg-card border-border-subtle rounded-(--just-radius-md) border p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <TokenChip
                    value={e.id}
                    text={e.id}
                    label={copy.copyRole}
                    copy={copy}
                    cls="text-sm"
                  />
                  <TokenChip
                    value={e.dart}
                    text="Dart"
                    label={copy.copyDart}
                    copy={copy}
                    cls={DART_CLS}
                  />
                </div>
                <div className="mt-2 space-y-1.5 text-xs">
                  {MODES.map((m, i) => (
                    <div
                      key={m}
                      className="flex items-start justify-between gap-2"
                    >
                      <span className="text-tertiary pt-0.5">
                        {meta.cols[i + 1]}
                      </span>
                      <TokenValue
                        color={e[m]}
                        meta={m === 'light' ? e.lightMeta : e.darkMeta}
                        copy={copy}
                      />
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
