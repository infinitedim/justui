'use client';

// Client leaf: the playground keeps the chosen props in state.
import { useState } from 'react';
import {
  ButtonFallback,
  PropsPanel,
  dartCode,
  type PlaygroundProps,
} from './button-playground-parts';
import type { Locale } from '@/lib/types/i18n';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { PlaygroundShell } from './playground/playground-shell';

const INITIAL: PlaygroundProps = {
  variant: 'primary',
  size: 'md',
  label: 'Save',
  loading: false,
  disabled: false,
  fullWidth: false,
};

/** Interactive JustButton playground: props on the left, live button and Dart code. */
export function ButtonPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [props, setProps] = useState<PlaygroundProps>(INITIAL);
  const update = (patch: Partial<PlaygroundProps>) =>
    setProps((current) => ({ ...current, ...patch }));

  return (
    <PlaygroundShell
      scene="button"
      lang={lang}
      props={{
        ...props,
        leading: props.leading ?? 'none',
        trailing: props.trailing ?? 'none',
      }}
      code={dartCode(props)}
      onReset={() => setProps(INITIAL)}
      controls={
        <PropsPanel
          props={props}
          onChange={update}
          dictionary={playgroundTranslations[lang]}
        />
      }
      preview={<ButtonFallback props={props} />}
    />
  );
}
