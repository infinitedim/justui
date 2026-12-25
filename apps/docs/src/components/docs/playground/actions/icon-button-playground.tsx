'use client';

// Client leaf: the playground keeps chosen icon button props in state.
import { useState } from 'react';
import { Plus, RefreshCw, Share2, Trash2 } from 'lucide-react';
import { KitIconButton } from '@/components/runner-kit/kit-actions';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import { kitButtonVariants } from '@/lib/constants/kit-classes';
import { cn } from '@/lib/helpers/cn';
import type { PlaygroundDictionary } from '@/lib/interfaces';
import type { Locale } from '@/lib/types';
import {
  BooleanField,
  ChoiceField,
  ControlGroup,
  SelectField,
  TextField,
} from '@/components/docs/playground/controls';
import { PlaygroundShell } from '@/components/docs/playground/playground-shell';
import {
  ICON_BUTTON_BOX_SIZES,
  ICON_BUTTON_GLYPH_SIZES,
  ICON_BUTTON_ICONS,
  ICON_BUTTON_SIZES,
  ICON_BUTTON_VARIANTS,
  INITIAL_ICON_BUTTON_CONFIG,
  iconButtonDartCode,
  type IconButtonConfig,
  type IconButtonIcon,
} from './icon-button-playground-helpers';

function IconPreview({ icon, size }: { icon: IconButtonIcon; size: number }) {
  const Icon =
    icon === 'share'
      ? Share2
      : icon === 'delete'
        ? Trash2
        : icon === 'refresh'
          ? RefreshCw
          : Plus;
  return <Icon size={size} aria-hidden="true" className="shrink-0" />;
}

function IconButtonFallback({ config }: { config: IconButtonConfig }) {
  const inactive = config.disabled || config.loading;
  return (
    <div className="flex w-full max-w-full items-center justify-center p-1">
      <KitIconButton
        label={config.tooltip}
        disabled={inactive}
        aria-busy={config.loading || undefined}
        className={cn(
          kitButtonVariants[config.variant],
          ICON_BUTTON_BOX_SIZES[config.size],
          inactive &&
            'bg-ip-sunken text-ip-text-disabled border-ip-border-subtle hover:bg-ip-sunken cursor-not-allowed shadow-none active:transform-none'
        )}
      >
        {config.loading ? (
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
          />
        ) : (
          <IconPreview
            icon={config.icon}
            size={ICON_BUTTON_GLYPH_SIZES[config.size]}
          />
        )}
      </KitIconButton>
    </div>
  );
}

interface IconButtonControlsProps {
  config: IconButtonConfig;
  onChange: (patch: Partial<IconButtonConfig>) => void;
  t: PlaygroundDictionary;
}

function IconButtonControls({ config, onChange, t }: IconButtonControlsProps) {
  return (
    <>
      <ControlGroup label={t.appearance}>
        <SelectField
          label={t.variant}
          options={ICON_BUTTON_VARIANTS}
          value={config.variant}
          onChange={(variant) => onChange({ variant })}
        />
        <ChoiceField
          label={t.size}
          options={ICON_BUTTON_SIZES}
          value={config.size}
          onChange={(size) => onChange({ size })}
        />
      </ControlGroup>
      <div className="min-w-0 space-y-4">
        <ControlGroup label={t.content}>
          <SelectField
            label={t.icon}
            options={ICON_BUTTON_ICONS}
            value={config.icon}
            onChange={(icon) => onChange({ icon })}
          />
          <TextField
            label={t.tooltip}
            value={config.tooltip}
            hint={t.textHint}
            onChange={(tooltip) => onChange({ tooltip })}
          />
        </ControlGroup>
        <ControlGroup label={t.behavior}>
          <div className="grid grid-cols-2 gap-3">
            <BooleanField
              label={t.loading}
              checked={config.loading}
              onChange={(loading) => onChange({ loading })}
            />
            <BooleanField
              label={t.disabled}
              checked={config.disabled}
              onChange={(disabled) => onChange({ disabled })}
            />
          </div>
        </ControlGroup>
      </div>
    </>
  );
}

/** Interactive JustIconButton playground with live preview and Dart output. */
export function IconButtonPlayground({ lang = 'en' }: { lang?: Locale }) {
  const [config, setConfig] = useState<IconButtonConfig>(
    INITIAL_ICON_BUTTON_CONFIG
  );
  const update = (patch: Partial<IconButtonConfig>) =>
    setConfig((current) => ({ ...current, ...patch }));
  return (
    <PlaygroundShell
      scene="icon-button"
      lang={lang}
      props={{ ...config }}
      code={iconButtonDartCode(config)}
      onReset={() => setConfig(INITIAL_ICON_BUTTON_CONFIG)}
      controls={
        <IconButtonControls
          config={config}
          onChange={update}
          t={playgroundTranslations[lang]}
        />
      }
      preview={<IconButtonFallback config={config} />}
    />
  );
}
