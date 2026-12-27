import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Accordion, Accordions } from 'fumadocs-ui/components/accordion';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import { CheckoutDemo } from '@/components/docs/checkout-demo';
import { ColorRoleTable } from '@/components/docs/color-role-table';
import {
  FormValidationDemo,
  PresetCompare,
  TintPreview,
  TouchTargetOverlay,
} from '@/components/docs/guides';
import { ComponentPlayground } from '@/components/docs/playground/component-playground';
import { BreakpointsPreview } from '@/components/docs/tokens/breakpoints-preview';
import { ColorRoleSpecimen } from '@/components/docs/tokens/color-role-specimen';
import { MotionPreview } from '@/components/docs/tokens/motion-preview';
import { MotionProfilesTable } from '@/components/docs/tokens/motion-profiles-table';
import { RadiusPreview } from '@/components/docs/tokens/radius-preview';
import { ShadowsPreview } from '@/components/docs/tokens/shadows-preview';
import {
  SpacingInsetsDemo,
  SpacingPreview,
} from '@/components/docs/tokens/spacing-preview';
import { TypographyPreview } from '@/components/docs/tokens/typography-preview';

interface GetStartedLinksProps {
  installation: string;
  quickStart: string;
}

function GetStartedLinks({ installation, quickStart }: GetStartedLinksProps) {
  const link =
    'just-press inline-flex min-h-11 items-center rounded-(--just-radius-md) border-(length:--just-border-width) px-5';

  return (
    <div className="not-prose my-4 flex flex-wrap gap-3 text-sm font-semibold">
      <a
        className={`${link} bg-primary-bg text-primary-fg border-primary-border shadow-sm hover:underline`}
        href="./installation"
      >
        {installation}
      </a>
      <a
        className={`${link} bg-card text-foreground border-border-control hover:bg-hover`}
        href="./quick-start"
      >
        {quickStart}
      </a>
    </div>
  );
}

/**
 * Global component map available to MDX content.
 * Centralized in a single module to control per-page bundles.
 */
export const mdxComponents = {
  ...defaultMdxComponents,
  GetStartedLinks,
  Tabs,
  Tab,
  Steps,
  Step,
  Accordions,
  Accordion,
  PresetCompare,
  TintPreview,
  TouchTargetOverlay,
  FormValidationDemo,
  ComponentPlayground,
  CheckoutDemo,
  ColorRoleTable,
  ColorRoleSpecimen,
  TypographyPreview,
  SpacingPreview,
  SpacingInsetsDemo,
  RadiusPreview,
  ShadowsPreview,
  MotionPreview,
  MotionProfilesTable,
  BreakpointsPreview,
};
