import { cn } from '@/lib/helpers/cn';
import { partCode } from '@/lib/helpers/parts';
import {
  ASM_PARTS,
  type AssemblyPart,
  type AssemblyRow,
} from './assembly-geometry';

interface AssemblySpineProps {
  label: string;
  showSaved: boolean;
  rows: AssemblyRow[];
  active: AssemblyPart | null;
  onPick: (part: AssemblyPart) => void;
}

export function AssemblySpine({
  label,
  showSaved,
  rows,
  active,
  onPick,
}: AssemblySpineProps) {
  return (
    <div
      data-asm-spine
      className="relative max-[960px]:hidden min-[960px]:block"
    >
      <p className="text-ip-text-secondary flex min-h-8 items-center justify-center text-[13px] font-semibold">
        {label}
      </p>
      <div className="mt-3 flex flex-col items-center gap-2">
        {ASM_PARTS.map((part) => {
          if (part === 'toast' && !showSaved) return null;
          const y = rows.find((row) => row.part === part)?.y;
          return (
            <button
              key={part}
              type="button"
              data-spine={part}
              style={y === undefined ? undefined : { top: y }}
              onClick={() => onPick(part)}
              className={cn(
                'z-10 flex h-6.5 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-semibold whitespace-nowrap',
                active === part
                  ? 'bg-ip-inverse text-ip-on-inverse'
                  : 'bg-ip-canvas text-ip-text-primary',
                y !== undefined && 'absolute left-1/2 -translate-1/2'
              )}
            >
              <span className="font-mono font-bold">{partCode(part)}</span>{' '}
              <span className="font-medium">{part}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
