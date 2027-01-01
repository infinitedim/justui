import dynamic from 'next/dynamic';
import type { ComponentType } from 'react';
import type { Locale } from '@/lib/types';

type PlaygroundComponent = ComponentType<{ lang: Locale }>;

/**
 * Lazy-loaded playground adapters for all 33 public registry components.
 * Using `next/dynamic` (SSR enabled) keeps shared MDX chunks under budget.
 */
export const PLAYGROUND_ADAPTERS = {
  accordion: dynamic(() =>
    import('./display/accordion-playground').then((m) => m.AccordionPlayground)
  ),
  avatar: dynamic(() =>
    import('./display/avatar-playground').then((m) => m.AvatarPlayground)
  ),
  'avatar-group': dynamic(() =>
    import('./display/avatar-group-playground').then(
      (m) => m.AvatarGroupPlayground
    )
  ),
  badge: dynamic(() =>
    import('./display/badge-playground').then((m) => m.BadgePlayground)
  ),
  'bottom-nav': dynamic(() =>
    import('./navigation/bottom-nav-playground').then(
      (m) => m.BottomNavPlayground
    )
  ),
  breadcrumb: dynamic(() =>
    import('./navigation/breadcrumb-playground').then(
      (m) => m.BreadcrumbPlayground
    )
  ),
  button: dynamic(() =>
    import('@/components/docs/button-playground').then(
      (m) => m.ButtonPlayground
    )
  ),
  card: dynamic(() =>
    import('./display/card-playground').then((m) => m.CardPlayground)
  ),
  carousel: dynamic(() =>
    import('./display/carousel-playground').then((m) => m.CarouselPlayground)
  ),
  checkbox: dynamic(() =>
    import('./inputs/checkbox-playground').then((m) => m.CheckboxPlayground)
  ),
  'date-picker': dynamic(() =>
    import('./inputs/date-picker-playground').then(
      (m) => m.DatePickerPlayground
    )
  ),
  'date-range-picker': dynamic(() =>
    import('./inputs/date-range-picker-playground').then(
      (m) => m.DateRangePickerPlayground
    )
  ),
  dialog: dynamic(() =>
    import('./dialog-playground').then((m) => m.DialogPlayground)
  ),
  'icon-button': dynamic(() =>
    import('./actions/icon-button-playground').then(
      (m) => m.IconButtonPlayground
    )
  ),
  input: dynamic(() =>
    import('./input-playground').then((m) => m.InputPlayground)
  ),
  progress: dynamic(() =>
    import('./display/progress-playground').then((m) => m.ProgressPlayground)
  ),
  radio: dynamic(() =>
    import('./inputs/radio-playground').then((m) => m.RadioPlayground)
  ),
  'radio-group': dynamic(() =>
    import('./inputs/radio-group-playground').then(
      (m) => m.RadioGroupPlayground
    )
  ),
  resizable: dynamic(() =>
    import('./layout/resizable-playground').then((m) => m.ResizablePlayground)
  ),
  'scroll-area': dynamic(() =>
    import('./layout/scroll-area-playground').then(
      (m) => m.ScrollAreaPlayground
    )
  ),
  select: dynamic(() =>
    import('./inputs/select-playground').then((m) => m.SelectPlayground)
  ),
  separator: dynamic(() =>
    import('./layout/separator-playground').then((m) => m.SeparatorPlayground)
  ),
  sheet: dynamic(() =>
    import('./overlays/sheet-playground').then((m) => m.SheetPlayground)
  ),
  sidebar: dynamic(() =>
    import('./navigation/sidebar-playground').then((m) => m.SidebarPlayground)
  ),
  skeleton: dynamic(() =>
    import('./display/skeleton-playground').then((m) => m.SkeletonPlayground)
  ),
  slider: dynamic(() =>
    import('./inputs/slider-playground').then((m) => m.SliderPlayground)
  ),
  switch: dynamic(() =>
    import('./inputs/switch-playground').then((m) => m.SwitchPlayground)
  ),
  table: dynamic(() =>
    import('./display/table-playground').then((m) => m.TablePlayground)
  ),
  tabs: dynamic(() =>
    import('./navigation/tabs-playground').then((m) => m.TabsPlayground)
  ),
  'time-picker': dynamic(() =>
    import('./inputs/time-picker-playground').then(
      (m) => m.TimePickerPlayground
    )
  ),
  toast: dynamic(() =>
    import('./overlays/toast-playground').then((m) => m.ToastPlayground)
  ),
  toggle: dynamic(() =>
    import('./actions/toggle-playground').then((m) => m.TogglePlayground)
  ),
  tooltip: dynamic(() =>
    import('./overlays/tooltip-playground').then((m) => m.TooltipPlayground)
  ),
} satisfies Record<string, PlaygroundComponent>;
