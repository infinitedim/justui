import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import { ButtonPlayground } from '@/components/docs/button-playground';
import { CheckoutDemo } from '@/components/docs/checkout-demo';
import { ColorRoleTable } from '@/components/docs/color-role-table';
import { JustButtonPreview } from '@/components/docs/just-button-preview';
import { ComponentPlayground } from '@/components/docs/playground/component-playground';

/**
 * Global component map available to MDX content.
 * Centralized in a single module to control per-page bundles.
 */
export const mdxComponents = {
  ...defaultMdxComponents,
  Tabs,
  Tab,
  ButtonPlayground,
  ComponentPlayground,
  CheckoutDemo,
  ColorRoleTable,
  JustButtonPreview,
};
