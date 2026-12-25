import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import { CheckoutDemo } from '@/components/docs/checkout-demo';
import { ColorRoleTable } from '@/components/docs/color-role-table';
import { ComponentPlayground } from '@/components/docs/playground/component-playground';
import { BreakpointsPreview } from '@/components/docs/tokens/breakpoints-preview';
import { MotionPreview } from '@/components/docs/tokens/motion-preview';
import { MotionProfilesTable } from '@/components/docs/tokens/motion-profiles-table';
import { RadiusPreview } from '@/components/docs/tokens/radius-preview';
import { ShadowsPreview } from '@/components/docs/tokens/shadows-preview';
import {
  SpacingInsetsDemo,
  SpacingPreview,
} from '@/components/docs/tokens/spacing-preview';
import { TypographyPreview } from '@/components/docs/tokens/typography-preview';

/**
 * Global component map available to MDX content.
 * Centralized in a single module to control per-page bundles.
 */
export const mdxComponents = {
  ...defaultMdxComponents,
  Tabs,
  Tab,
  ComponentPlayground,
  CheckoutDemo,
  ColorRoleTable,
  TypographyPreview,
  SpacingPreview,
  SpacingInsetsDemo,
  RadiusPreview,
  ShadowsPreview,
  MotionPreview,
  MotionProfilesTable,
  BreakpointsPreview,
};
