'use client';

// Client leaf: manages playground configuration state for JustCarousel.
import { useState } from 'react';
import {
  AdvancedControls,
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
  CarouselFallback,
  type CarouselConfig,
  type CarouselIndicator,
  type CarouselIndicatorPosition,
  type CarouselTransition,
} from './carousel-fallback';

const INDICATORS: readonly CarouselIndicator[] = [
  'dots',
  'line',
  'fraction',
  'none',
];
const POSITIONS: readonly CarouselIndicatorPosition[] = ['inside', 'outside'];
const TRANSITIONS: readonly CarouselTransition[] = [
  'none',
  'slide',
  'scale',
  'fade',
];

const INITIAL: CarouselConfig = {
  indicator: 'dots',
  indicatorPosition: 'outside',
  transition: 'none',
  showArrows: false,
  loop: false,
  autoPlay: false,
  count: 3,
};

function carouselDartCode(config: CarouselConfig): string {
  const args: string[] = [];
  if (!config.loop) args.push('      loop: false,');
  if (config.indicator !== 'dots')
    args.push(`      indicator: .${config.indicator},`);
  if (config.indicatorPosition !== 'inside')
    args.push(`      indicatorPosition: .${config.indicatorPosition},`);
  if (config.transition !== 'slide')
    args.push(`      transition: .${config.transition},`);
  if (config.showArrows) args.push('      showArrows: true,');
  if (config.autoPlay)
    args.push('      autoScroll: const JustCarouselAutoScroll(),');
  const slides = Array.from({ length: config.count }, (_, index) => {
    const label = `Slide ${index + 1} of ${config.count}`;
    return `        Center(child: Text(${dartString(label)})),`;
  }).join('\n');
  return [
    "import 'package:flutter/widgets.dart';",
    "import 'package:your_app/core/just_ui_core.dart';",
    "import 'package:your_app/widgets/carousel/just_carousel.dart';",
    '',
    'Widget buildCarousel(BuildContext context) {',
    '  return SizedBox(',
    '    width: 240,',
    '    height: 140,',
    '    child: JustCarousel(',
    ...args,
    '      children: <Widget>[',
    slides,
    '      ],',
    '    ),',
    '  );',
    '}',
  ].join('\n');
}

export function CarouselPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<CarouselConfig>(INITIAL);
  const t = playgroundTranslations[lang];
  const kit = getKitDictionary(lang);
  const update = (patch: Partial<CarouselConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));

  return (
    <PlaygroundShell
      scene="carousel"
      lang={lang}
      layout="wide"
      props={{ ...config }}
      code={carouselDartCode(config)}
      onReset={() => setConfig(INITIAL)}
      preview={
        <CarouselFallback
          config={config}
          label={kit.slidesLabel}
          slideTemplate={kit.slide}
          dotTemplate={kit.slideAria}
          previousLabel={kit.previousValueLabel}
          nextLabel={kit.nextValueLabel}
          pauseLabel={t.pause}
          playLabel={t.play}
        />
      }
      controls={
        <>
          <ControlGroup label={t.appearance}>
            <ChoiceField
              label={t.mode}
              options={INDICATORS}
              value={config.indicator}
              onChange={(indicator) => update({ indicator })}
            />
            <ChoiceField
              label={t.position}
              options={POSITIONS}
              value={config.indicatorPosition}
              onChange={(indicatorPosition) => update({ indicatorPosition })}
            />
          </ControlGroup>
          <ControlGroup label={t.behavior}>
            <NumberField
              label={t.count}
              value={config.count}
              min={2}
              max={5}
              onChange={(count) => update({ count })}
            />
            <BooleanField
              label={t.showArrows}
              checked={config.showArrows}
              onChange={(showArrows) => update({ showArrows })}
            />
            <BooleanField
              label={t.loop}
              checked={config.loop}
              onChange={(loop) => update({ loop })}
            />
          </ControlGroup>
          <AdvancedControls label={t.advanced} className="@xl:col-span-2">
            <ChoiceField
              label={t.transition}
              options={TRANSITIONS}
              value={config.transition}
              onChange={(transition) => update({ transition })}
            />
            <BooleanField
              label={t.autoPlay}
              checked={config.autoPlay}
              onChange={(autoPlay) => update({ autoPlay })}
            />
          </AdvancedControls>
        </>
      }
    />
  );
}
