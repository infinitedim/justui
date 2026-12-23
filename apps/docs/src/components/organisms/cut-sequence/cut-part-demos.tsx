'use client';

// Client leaf: interactive runner-kit previews for the 7 CutSequence parts.
import { useId } from 'react';
import {
  KitAvatarGroup,
  KitTooltip,
} from '@/components/runner-kit/kit-display';
import { KitSelect } from '@/components/runner-kit/kit-fields';
import { KitBreadcrumb } from '@/components/runner-kit/kit-navigation';
import { KitProgress } from '@/components/runner-kit/kit-range';
import {
  KitRadioGroup,
  KitToggle,
} from '@/components/runner-kit/kit-selection';
import type { CutPartSlug } from '@/lib/types/cut-deal';
import type { KitDictionary } from '@/lib/interfaces/kit-translations';

interface CutPartPreviewProps {
  slug: CutPartSlug;
  kit: KitDictionary;
}

/** Interactive Ink and Paper preview widget for one CUT_POOL part. */
export function CutPartPreview({ slug, kit }: CutPartPreviewProps) {
  const uid = useId();
  switch (slug) {
    case 'radio-group':
      return (
        <KitRadioGroup
          label={kit.sendTo}
          name={`cut-radio-${uid}`}
          options={['Email', 'Push']}
          defaultIndex={0}
        />
      );
    case 'select':
      return (
        <KitSelect
          label={kit.frequency}
          options={[kit.weekly, kit.monthly]}
          className="max-w-50"
        />
      );
    case 'progress':
      return (
        <KitProgress label={kit.uploading} value={60} className="max-w-50" />
      );
    case 'avatar-group':
      return <KitAvatarGroup initials={['AP', 'BS', 'CL']} />;
    case 'toggle':
      return <KitToggle label={kit.bold} defaultPressed />;
    case 'tooltip':
      return <KitTooltip label={kit.copy} />;
    case 'breadcrumb':
      return (
        <KitBreadcrumb
          label={kit.breadcrumb}
          trail={['Docs', 'Widgets']}
          current="Button"
        />
      );
  }
}
