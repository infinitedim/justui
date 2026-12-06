/** Commands from packages/cli/src/main.rs (`add --dry-run`, `diff`). */
const PREVIEW_COMMANDS = ['justui add button --dry-run', 'justui diff button'];

export interface SourceCommandListProps {
  dryRunNote: string;
  diffNote: string;
}

/** Shows the two pre-write verification commands below the code stage. */
export function SourceCommandList({
  dryRunNote,
  diffNote,
}: SourceCommandListProps) {
  const notes = [dryRunNote, diffNote];
  return (
    <div className="flex flex-col">
      {PREVIEW_COMMANDS.map((command, index) => (
        <div
          key={command}
          className="border-ip-border-subtle flex flex-col gap-0.5 border-t py-3 last:border-b"
        >
          <code className="text-ip-text-primary font-mono text-[13px] wrap-anywhere">
            {command}
          </code>
          <span className="text-ip-text-secondary text-[13px]/5">
            {notes[index]}
          </span>
        </div>
      ))}
    </div>
  );
}

export interface SurfaceMappingTableProps {
  surfaceColumn: string;
  textColumn: string;
}

const SURFACE_MAPPINGS = [
  { surface: 'canvas', text: 'textPrimary', swatch: 'bg-ip-canvas' },
  { surface: 'inverse', text: 'onInverse', swatch: 'bg-ip-inverse' },
] as const;

/** Maps paper and ink surface roles to their contrast-resolved text tokens. */
export function SurfaceMappingTable({
  surfaceColumn,
  textColumn,
}: SurfaceMappingTableProps) {
  return (
    <table className="w-full border-collapse text-[13px]/5">
      <thead>
        <tr>
          <th className="text-ip-text-tertiary py-2 pr-3 text-left font-semibold">
            {surfaceColumn}
          </th>
          <th className="text-ip-text-tertiary py-2 text-left font-semibold">
            {textColumn}
          </th>
        </tr>
      </thead>
      <tbody>
        {SURFACE_MAPPINGS.map((row) => (
          <tr key={row.surface} className="border-ip-border-subtle border-t">
            <th scope="row" className="py-2 pr-3 text-left font-normal">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`border-ip-border-control size-4 shrink-0 rounded-[4px] border ${row.swatch}`}
                />
                <code className="font-mono">{row.surface}</code>
              </span>
            </th>
            <td className="py-2">
              <code className="font-mono">{row.text}</code>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
