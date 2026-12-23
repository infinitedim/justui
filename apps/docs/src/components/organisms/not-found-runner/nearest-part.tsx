import { Gate } from '@/components/atoms/gate';
import { CopyControl } from '@/components/molecules/copy-control';
import { LivePart } from '@/components/molecules/live-part';
import { STAGE_HEIGHTS } from '@/components/organisms/parts-index/stage-heights';
import { KitPart } from '@/components/runner-kit/kit-part';
import { cn } from '@/lib/helpers/cn';
import { isFlutterScene } from '@/lib/flutter-bridge';
import { isWidePart } from '@/lib/helpers/part-groups';
import { partCode } from '@/lib/helpers/parts';
import type { NearestPartProps } from './not-found-runner.types';

/** Compact scenes that reach 220-240 px plus neobrutalism shadow. */
const ROOMY_PARTS: ReadonlySet<string> = new Set([
  'card',
  'input',
  'select',
  'slider',
  'tabs',
  'toast',
]);

function partBasis(slug: string): string {
  if (isWidePart(slug)) return 'flex-[1_1_320px]';
  if (ROOMY_PARTS.has(slug)) return 'flex-[1_1_260px]';
  return 'flex-[1_1_220px]';
}

/** A real part close to the missing one: its gate, live demo and command. */
export function NearestPart({ slug, lang, kit, site }: NearestPartProps) {
  const command = `justui add ${slug}`;
  const part = <KitPart slug={slug} t={kit} uid={`nf-${slug}`} />;
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col items-start gap-3.5',
        partBasis(slug)
      )}
    >
      <Gate
        code={partCode(slug)}
        name={slug}
        selected={false}
        className="ml-5"
      />
      <div className="flex min-h-28 w-full flex-1 flex-col items-start justify-center">
        {isFlutterScene(slug) ? (
          <LivePart
            scene={slug}
            lang={lang}
            className={cn('w-full flex-1', STAGE_HEIGHTS[slug])}
          >
            {part}
          </LivePart>
        ) : (
          part
        )}
      </div>
      <div className="bg-ip-sunken flex h-10 w-full max-w-70 items-center gap-1 rounded-[10px] pr-1 pl-3">
        <code className="text-ip-text-primary min-w-0 flex-1 truncate font-mono text-[13px]">
          {command}
        </code>
        <CopyControl
          text={command}
          label={`${site.copy} ${command}`}
          copyText={site.copy}
          copiedText={site.copied}
          className="size-8 [&>svg]:size-[15px]"
        />
      </div>
    </div>
  );
}
