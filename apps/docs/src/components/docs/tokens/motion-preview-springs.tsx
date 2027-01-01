import {
  SPRING_TOKENS,
  type SpringToken,
} from '@/lib/constants/token-docs-data';
import type { TokenDocsCopy } from '@/lib/constants/token-docs-translations';
import { TokenCopyButton } from './token-copy-button';

const DASH: Record<string, string | undefined> = {
  smooth: '6 3',
  expressive: '2 3',
};
const px = (v: number) => 24 + v * 192;

function springPath(s: SpringToken): string {
  const w0 = Math.sqrt(s.stiffness / s.mass);
  const z = s.damping / (2 * Math.sqrt(s.stiffness * s.mass));
  const val = (t: number) => {
    if (z < 1) {
      const wd = w0 * Math.sqrt(1 - z * z);
      const ratio = z / Math.sqrt(1 - z * z);
      return (
        1 -
        Math.exp(-z * w0 * t) * (Math.cos(wd * t) + ratio * Math.sin(wd * t))
      );
    }
    const rt = Math.sqrt(Math.max(0, z * z - 1));
    if (rt === 0) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    const [r1, r2] = [-w0 * (z - rt), -w0 * (z + rt)];
    return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
  };
  return Array.from({ length: 49 }, (_, i) => {
    const f = i / 48;
    return `${i ? 'L' : 'M'}${px(f).toFixed(1)} ${(128 - val(f * 0.8) * 84).toFixed(1)}`;
  }).join(' ');
}

function springStroke(name: string): string {
  return name === 'smooth'
    ? 'var(--just-text-secondary)'
    : 'var(--just-text-primary)';
}

export function SpringPlot({ t }: { t: TokenDocsCopy }) {
  return (
    <section
      aria-label={t.motion.springsLabel}
      className="border-border-subtle space-y-3 border-t pt-5"
    >
      <svg
        viewBox="0 0 240 148"
        role="img"
        aria-label={t.motion.springsLabel}
        className="bg-sunken border-border-subtle max-h-56 w-full rounded-(--just-radius-md) border"
      >
        <path d="M24 128H216" stroke="var(--just-border-subtle)" />
        <path
          d="M24 44H216"
          stroke="var(--just-border-subtle)"
          strokeDasharray="4 4"
        />
        {SPRING_TOKENS.map((s) => (
          <path
            key={s.name}
            d={springPath(s)}
            fill="none"
            stroke={springStroke(s.name)}
            strokeWidth={s.name === 'snappy' ? 2.25 : 2}
            strokeDasharray={DASH[s.name]}
            strokeLinecap="round"
          />
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {SPRING_TOKENS.map((s) => {
          const dart = `JustSpring.${s.name}`;
          return (
            <div key={s.name} className="flex items-center gap-1.5 text-xs">
              <svg
                width="18"
                height="8"
                aria-hidden="true"
                className="shrink-0"
              >
                <line
                  x1="0"
                  y1="4"
                  x2="18"
                  y2="4"
                  stroke={springStroke(s.name)}
                  strokeWidth="2"
                  strokeDasharray={DASH[s.name]}
                />
              </svg>
              <TokenCopyButton
                value={dart}
                ariaLabel={`${t.copy}: ${dart}`}
                copiedLabel={t.copied}
                failedLabel={t.copyFailed}
                className="-mx-1"
              >
                <code className="text-foreground font-medium">{dart}</code>
              </TokenCopyButton>
              <span className="text-tertiary tabular-nums">
                m {s.mass} / k {s.stiffness} / c {s.damping}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
