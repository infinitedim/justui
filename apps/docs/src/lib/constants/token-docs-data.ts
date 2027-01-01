/** Static typography scale entry mirrored from packages/tokens/lib/src/typography.dart. */
export interface TypographyToken {
  readonly name: string;
  readonly size: number;
  readonly weight: number;
  readonly weightLabel: string;
  readonly height: number;
  readonly letterSpacing: number;
  readonly fluidMin: number | null;
  readonly fluidMax: number | null;
}

/** Spacing scale entry mirrored from packages/tokens/lib/src/spacing.dart. */
export interface SpacingToken {
  readonly name: string;
  readonly value: number;
  readonly fluidMin: number;
  readonly fluidMax: number;
}

/** Radius scale entry mirrored from packages/tokens/lib/src/radius.dart. */
export interface RadiusToken {
  readonly name: string;
  readonly value: number;
  readonly fluidMin: number;
  readonly fluidMax: number;
}

/** Shadow tier entry mirrored from packages/core/lib/src/theme/schemes/shadow_scheme.dart. */
export interface ShadowToken {
  readonly name: string;
  readonly defaultElevation: number | null;
  readonly neoOffset: number;
}

/** Motion duration entry mirrored from packages/tokens/lib/src/duration.dart. */
export interface DurationToken {
  readonly name: string;
  readonly ms: number;
}

/** Cubic bezier curve entry mirrored from packages/tokens/lib/src/duration.dart. */
export interface CurveToken {
  readonly name: string;
  readonly points: readonly [number, number, number, number];
  readonly label: string;
}

/** Spring physics entry mirrored from packages/tokens/lib/src/motion.dart. */
export interface SpringToken {
  readonly name: string;
  readonly mass: number;
  readonly stiffness: number;
  readonly damping: number;
}

/** Motion profile summary mirrored from packages/tokens/lib/src/motion.dart. */
export interface MotionProfileToken {
  readonly name: string;
  readonly durations: readonly [number, number, number, number, number];
  readonly defaultCurve: string;
  readonly enterCurve: string;
  readonly exitCurve: string;
  readonly springLabel: string;
  readonly previewSpring: {
    readonly mass: number;
    readonly stiffness: number;
    readonly damping: number;
  };
}

/** Breakpoint entry mirrored from packages/tokens/lib/src/breakpoints.dart. */
export interface BreakpointToken {
  readonly name: string;
  readonly width: number;
}

export const FLUID_MIN_WIDTH = 640;
export const FLUID_MAX_WIDTH = 1024;

export const TYPOGRAPHY_TOKENS: readonly TypographyToken[] = [
  {
    name: 'displayLg',
    size: 48,
    weight: 700,
    weightLabel: 'w700',
    height: 1.2,
    letterSpacing: -0.96,
    fluidMin: 36,
    fluidMax: 48,
  },
  {
    name: 'displayMd',
    size: 36,
    weight: 700,
    weightLabel: 'w700',
    height: 1.2,
    letterSpacing: -0.72,
    fluidMin: 30,
    fluidMax: 38,
  },
  {
    name: 'displaySm',
    size: 30,
    weight: 600,
    weightLabel: 'w600',
    height: 1.3,
    letterSpacing: -0.6,
    fluidMin: 24,
    fluidMax: 32,
  },
  {
    name: 'headingLg',
    size: 24,
    weight: 600,
    weightLabel: 'w600',
    height: 1.3,
    letterSpacing: -0.24,
    fluidMin: 20,
    fluidMax: 24,
  },
  {
    name: 'headingMd',
    size: 20,
    weight: 600,
    weightLabel: 'w600',
    height: 1.4,
    letterSpacing: -0.2,
    fluidMin: 18,
    fluidMax: 20,
  },
  {
    name: 'headingSm',
    size: 16,
    weight: 600,
    weightLabel: 'w600',
    height: 1.4,
    letterSpacing: -0.16,
    fluidMin: 16,
    fluidMax: 18,
  },
  {
    name: 'bodyLg',
    size: 18,
    weight: 400,
    weightLabel: 'w400',
    height: 1.6,
    letterSpacing: 0,
    fluidMin: 15,
    fluidMax: 16,
  },
  {
    name: 'bodyMd',
    size: 16,
    weight: 400,
    weightLabel: 'w400',
    height: 1.6,
    letterSpacing: 0,
    fluidMin: 13,
    fluidMax: 14,
  },
  {
    name: 'bodySm',
    size: 14,
    weight: 400,
    weightLabel: 'w400',
    height: 1.5,
    letterSpacing: 0,
    fluidMin: 11,
    fluidMax: 12,
  },
  {
    name: 'caption',
    size: 12,
    weight: 400,
    weightLabel: 'w400',
    height: 1.4,
    letterSpacing: 0,
    fluidMin: null,
    fluidMax: null,
  },
  {
    name: 'overline',
    size: 11,
    weight: 500,
    weightLabel: 'w500',
    height: 1.5,
    letterSpacing: 0.55,
    fluidMin: null,
    fluidMax: null,
  },
];

export const SPACING_TOKENS: readonly SpacingToken[] = [
  { name: 'xxs', value: 2, fluidMin: 1.5, fluidMax: 2 },
  { name: 'xs', value: 4, fluidMin: 3, fluidMax: 4 },
  { name: 'sm', value: 8, fluidMin: 6, fluidMax: 8 },
  { name: 'md', value: 12, fluidMin: 9, fluidMax: 12 },
  { name: 'lg', value: 16, fluidMin: 12, fluidMax: 16 },
  { name: 'xl', value: 24, fluidMin: 18, fluidMax: 24 },
  { name: 'xxl', value: 32, fluidMin: 24, fluidMax: 32 },
  { name: 'xxxl', value: 48, fluidMin: 36, fluidMax: 48 },
  { name: 'huge', value: 64, fluidMin: 48, fluidMax: 64 },
];

export const RADIUS_TOKENS: readonly RadiusToken[] = [
  { name: 'none', value: 0, fluidMin: 0, fluidMax: 0 },
  { name: 'xs', value: 2, fluidMin: 1.5, fluidMax: 2 },
  { name: 'sm', value: 4, fluidMin: 3, fluidMax: 4 },
  { name: 'md', value: 8, fluidMin: 6, fluidMax: 8 },
  { name: 'lg', value: 12, fluidMin: 8, fluidMax: 12 },
  { name: 'xl', value: 16, fluidMin: 12, fluidMax: 16 },
  { name: 'xxl', value: 24, fluidMin: 16, fluidMax: 24 },
  { name: 'full', value: 9999, fluidMin: 9999, fluidMax: 9999 },
];

export const SHADOW_TOKENS: readonly ShadowToken[] = [
  { name: 'xs', defaultElevation: null, neoOffset: 2 },
  { name: 'sm', defaultElevation: null, neoOffset: 4 },
  { name: 'md', defaultElevation: 4, neoOffset: 6 },
  { name: 'lg', defaultElevation: 10, neoOffset: 8 },
  { name: 'xl', defaultElevation: 20, neoOffset: 10 },
  { name: 'xxl', defaultElevation: 25, neoOffset: 12 },
];

export const DURATION_TOKENS: readonly DurationToken[] = [
  { name: 'instant', ms: 50 },
  { name: 'fast', ms: 150 },
  { name: 'normal', ms: 250 },
  { name: 'slow', ms: 400 },
  { name: 'slower', ms: 600 },
];

export const CURVE_TOKENS: readonly CurveToken[] = [
  {
    name: 'emphasized',
    points: [0.2, 0.0, 0.0, 1.0],
    label: 'Cubic(0.2, 0.0, 0.0, 1.0)',
  },
  {
    name: 'emphasizedDecelerate',
    points: [0.05, 0.7, 0.1, 1.0],
    label: 'Cubic(0.05, 0.7, 0.1, 1.0)',
  },
  {
    name: 'emphasizedAccelerate',
    points: [0.3, 0.0, 0.8, 0.15],
    label: 'Cubic(0.3, 0.0, 0.8, 0.15)',
  },
  {
    name: 'standard',
    points: [0.2, 0.0, 0.0, 1.0],
    label: 'Cubic(0.2, 0.0, 0.0, 1.0)',
  },
  {
    name: 'standardDecelerate',
    points: [0.0, 0.0, 0.2, 1.0],
    label: 'Cubic(0.0, 0.0, 0.2, 1.0)',
  },
  {
    name: 'sharp',
    points: [0.4, 0.0, 0.6, 1.0],
    label: 'Cubic(0.4, 0.0, 0.6, 1.0)',
  },
  {
    name: 'spring',
    points: [0.34, 1.56, 0.64, 1.0],
    label: 'Cubic(0.34, 1.56, 0.64, 1.0)',
  },
  {
    name: 'mechanical',
    points: [0.0, 0.0, 1.0, 1.0],
    label: 'Curves.linear',
  },
];

export const SPRING_TOKENS: readonly SpringToken[] = [
  { name: 'snappy', mass: 1.0, stiffness: 400.0, damping: 30.0 },
  { name: 'smooth', mass: 1.0, stiffness: 220.0, damping: 25.0 },
  { name: 'expressive', mass: 1.0, stiffness: 180.0, damping: 14.0 },
];

export const MOTION_PROFILE_TOKENS: readonly MotionProfileToken[] = [
  {
    name: 'standard',
    durations: [50, 150, 250, 400, 600],
    defaultCurve: 'JustCurves.default_',
    enterCurve: 'JustCurves.enter',
    exitCurve: 'JustCurves.exit',
    springLabel: 'JustSpring.snappy',
    previewSpring: { mass: 1.0, stiffness: 400.0, damping: 30.0 },
  },
  {
    name: 'expressive',
    durations: [50, 200, 350, 500, 700],
    defaultCurve: 'Curves.easeInOutBack',
    enterCurve: 'Curves.easeOutBack',
    exitCurve: 'Curves.easeInBack',
    springLabel: 'JustSpring.expressive',
    previewSpring: { mass: 1.0, stiffness: 180.0, damping: 14.0 },
  },
  {
    name: 'compact',
    durations: [50, 100, 180, 300, 450],
    defaultCurve: 'Curves.easeOutQuad',
    enterCurve: 'Curves.easeOutCubic',
    exitCurve: 'Curves.easeInCubic',
    springLabel: 'JustSpring.snappy',
    previewSpring: { mass: 1.0, stiffness: 400.0, damping: 30.0 },
  },
  {
    name: 'neobrutalism',
    durations: [40, 100, 150, 250, 400],
    defaultCurve: 'Curves.linear',
    enterCurve: 'Curves.easeOutQuad',
    exitCurve: 'Curves.easeInQuad',
    springLabel: 'm: 0.5, k: 600, c: 40',
    previewSpring: { mass: 0.5, stiffness: 600.0, damping: 40.0 },
  },
  {
    name: 'reduced',
    durations: [0, 0, 0, 0, 0],
    defaultCurve: 'Curves.linear',
    enterCurve: 'Curves.linear',
    exitCurve: 'Curves.linear',
    springLabel: 'm: 1.0, k: 1000, c: 100',
    previewSpring: { mass: 1.0, stiffness: 1000.0, damping: 100.0 },
  },
];

export const BREAKPOINT_TOKENS: readonly BreakpointToken[] = [
  { name: 'sm', width: 640 },
  { name: 'md', width: 768 },
  { name: 'lg', width: 1024 },
  { name: 'xl', width: 1280 },
  { name: 'xxl', width: 1536 },
];
