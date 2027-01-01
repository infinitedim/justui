'use client';

// Client leaf: manages playground configuration state for JustSkeleton.
import { useState } from 'react';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  NumberField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { getKitDictionary } from '@/lib/helpers/kit-translations';
import { dartString } from '@/lib/helpers/playground-code';
import type { Locale } from '@/lib/types';
import {
  SkeletonFallback,
  type SkeletonConfig,
  type SkeletonShape,
  type SkeletonSize,
} from './skeleton-fallback';

const SHAPES: readonly SkeletonShape[] = [
  'composite',
  'circle',
  'rect',
  'text',
];
const SIZES: readonly SkeletonSize[] = ['sm', 'md', 'lg'];
const CIRCLE_SIZES: Record<SkeletonSize, number> = { sm: 32, md: 40, lg: 56 };
const BAR_HEIGHTS: Record<SkeletonSize, number> = { sm: 10, md: 12, lg: 16 };
const RECT_HEIGHTS: Record<SkeletonSize, number> = { sm: 48, md: 72, lg: 96 };

const INITIAL: SkeletonConfig = {
  shape: 'composite',
  size: 'md',
  count: 2,
  loading: true,
  animated: false,
};

function skeletonBodyDart(config: SkeletonConfig, title: string): string {
  const styleExpr = config.animated
    ? ''
    : 'style: const JustSkeletonStyle(duration: .zero)';
  const constStyleExpr = config.animated
    ? ''
    : 'style: JustSkeletonStyle(duration: .zero)';
  const optStyle = styleExpr ? `, ${styleExpr}` : '';
  const optConstStyle = constStyleExpr ? `, ${constStyleExpr}` : '';
  if (config.shape === 'circle' && config.loading) {
    return `  return JustSkeleton.circle(size: ${CIRCLE_SIZES[config.size]}${optStyle});`;
  }
  if (config.shape === 'rect' && config.loading) {
    return `  return JustSkeleton.rect(width: 180, height: ${RECT_HEIGHTS[config.size]}${optStyle});`;
  }
  if (config.shape === 'text' && config.loading) {
    const bars = Array.from({ length: config.count }, (_, index) => {
      const width = index === config.count - 1 && index > 0 ? 100 : 150;
      return `      JustSkeleton.text(width: ${width}, height: ${BAR_HEIGHTS[config.size]}${optConstStyle}),`;
    }).join('\n      SizedBox(height: 8),\n');
    return `  return Column(\n    mainAxisSize: .min,\n    crossAxisAlignment: .start,\n    children: const <Widget>[\n${bars}\n    ],\n  );`;
  }
  if (config.shape === 'composite' && config.loading) {
    const bars = Array.from({ length: config.count }, (_, index) => {
      const width = index === config.count - 1 && index > 0 ? 100 : 150;
      return `          JustSkeleton.rect(width: ${width}, height: ${BAR_HEIGHTS[config.size]}${optConstStyle}),`;
    }).join('\n          SizedBox(height: 8),\n');
    return [
      '  return Row(',
      '    mainAxisSize: .min,',
      '    children: const <Widget>[',
      `      JustSkeleton.circle(size: ${CIRCLE_SIZES[config.size]}${optConstStyle}),`,
      '      SizedBox(width: 12),',
      '      Column(',
      '        mainAxisSize: .min,',
      '        crossAxisAlignment: .start,',
      '        children: <Widget>[',
      bars,
      '        ],',
      '      ),',
      '    ],',
      '  );',
    ].join('\n');
  }
  const lines = Array.from({ length: config.count }, (_, index) => {
    const text = index === 0 ? title : 'lib/widgets/skeleton';
    return `        Text(${dartString(text)}),`;
  }).join('\n');
  const styleLine = styleExpr ? `\n    ${styleExpr},` : '';
  return [
    '  return JustSkeleton(',
    `    loading: ${config.loading},${styleLine}`,
    '    child: Column(',
    '      mainAxisSize: .min,',
    '      crossAxisAlignment: .start,',
    '      children: const <Widget>[',
    lines,
    '      ],',
    '    ),',
    '  );',
  ].join('\n');
}

function skeletonDartCode(config: SkeletonConfig, title: string): string {
  const imports = [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/widgets/skeleton/just_skeleton.dart';",
  ];
  if (!config.animated) {
    imports.push(
      "import 'package:your_app/widgets/skeleton/just_skeleton_style.dart';"
    );
  }
  return [
    ...imports,
    '',
    'Widget buildSkeleton() {',
    skeletonBodyDart(config, title),
    '}',
  ].join('\n');
}

export function SkeletonPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<SkeletonConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const kit = getKitDictionary(lang);
  const update = (patch: Partial<SkeletonConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));

  return (
    <PlaygroundShell
      scene="skeleton"
      lang={lang}
      props={{ ...config }}
      code={skeletonDartCode(config, kit.files)}
      onReset={() => setConfig(INITIAL)}
      preview={<SkeletonFallback config={config} title={kit.files} />}
      controls={
        <>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.shape}
              options={SHAPES}
              value={config.shape}
              onChange={(shape) => update({ shape })}
            />
            <ChoiceField
              label={t.size}
              options={SIZES}
              value={config.size}
              onChange={(size) => update({ size })}
            />
          </ControlGroup>
          <ControlGroup label={t.behavior}>
            <NumberField
              label={t.count}
              value={config.count}
              min={1}
              max={4}
              onChange={(count) => update({ count })}
            />
            <div className="grid grid-cols-2 gap-3">
              <BooleanField
                label={t.loading}
                checked={config.loading}
                onChange={(loading) => update({ loading })}
              />
              <BooleanField
                label={t.animated}
                checked={config.animated}
                onChange={(animated) => update({ animated })}
              />
            </div>
          </ControlGroup>
        </>
      }
    />
  );
}
