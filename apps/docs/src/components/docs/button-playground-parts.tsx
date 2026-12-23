'use client';

// Client leaf: controls edit the Button adapter's configuration.
import { ArrowRight, CircleX, Plus } from 'lucide-react';
import { KitButton } from '@/components/runner-kit/kit-actions';
import { cn } from '@/lib/helpers/cn';
import { dartString } from '@/lib/helpers/playground-code';
import { playgroundTranslations } from '@/lib/constants/playground-translations';
import type { PlaygroundDictionary } from '@/lib/interfaces/playground-translations';
import {
  AdvancedControls,
  BooleanField,
  ChoiceField,
  ControlGroup,
  SelectField,
  TextField,
} from './playground/controls';
import type { JustButtonSize, JustButtonVariant } from './just-button-preview';

export { CopyCode } from './playground/code-panel';

const VARIANTS = [
  'primary',
  'secondary',
  'ghost',
  'destructive',
  'link',
] as const;
const SIZES = ['xs', 'sm', 'md', 'lg', 'xl'] as const;
const ICONS = ['none', 'add', 'arrowForward'] as const;
type IconChoice = (typeof ICONS)[number];

export interface PlaygroundProps {
  variant: JustButtonVariant;
  size: JustButtonSize;
  label: string;
  loading: boolean;
  disabled: boolean;
  fullWidth: boolean;
  leading?: IconChoice;
  trailing?: IconChoice;
}

/** The Dart call for the chosen props; defaults are left out. */
export function dartCode(props: PlaygroundProps): string {
  const lines = [`  label: ${dartString(props.label)},`];
  if (props.variant !== 'primary') lines.push(`  variant: .${props.variant},`);
  if (props.size !== 'md') lines.push(`  size: .${props.size},`);
  if (props.loading) lines.push('  isLoading: true,');
  if (props.disabled) lines.push('  isDisabled: true,');
  if (props.fullWidth) lines.push('  isFullWidth: true,');
  if (props.leading && props.leading !== 'none')
    lines.push(
      `  leading: const Icon(Icons.${props.leading === 'add' ? 'add' : 'arrow_forward'}),`
    );
  if (props.trailing && props.trailing !== 'none')
    lines.push(
      `  trailing: const Icon(Icons.${props.trailing === 'add' ? 'add' : 'arrow_forward'}),`
    );
  lines.push('  onPressed: () {},');
  return `JustButton(\n${lines.join('\n')}\n)`;
}

interface PropsPanelProps {
  props: PlaygroundProps;
  onChange: (patch: Partial<PlaygroundProps>) => void;
  dictionary?: PlaygroundDictionary;
}

export function PropsPanel({
  props,
  onChange,
  dictionary: t = playgroundTranslations.en,
}: PropsPanelProps) {
  return (
    <>
      <ControlGroup label={t.appearance}>
        <SelectField
          label={t.variant}
          options={VARIANTS}
          value={props.variant}
          onChange={(variant) => onChange({ variant })}
        />
        <ChoiceField
          label={t.size}
          options={SIZES}
          value={props.size}
          onChange={(size) => onChange({ size })}
        />
      </ControlGroup>
      <div className="min-w-0 space-y-4">
        <ControlGroup label={t.content}>
          <TextField
            label={t.label}
            value={props.label}
            hint={t.textHint}
            onChange={(label) => onChange({ label })}
          />
        </ControlGroup>
        <ControlGroup label={t.behavior}>
          <div className="grid grid-cols-2 gap-3">
            <BooleanField
              label={t.loading}
              checked={props.loading}
              onChange={(loading) => onChange({ loading })}
            />
            <BooleanField
              label={t.disabled}
              checked={props.disabled}
              onChange={(disabled) => onChange({ disabled })}
            />
          </div>
        </ControlGroup>
      </div>
      <AdvancedControls label={t.advanced} className="@xl:col-span-2">
        <BooleanField
          label={t.fullWidth}
          checked={props.fullWidth}
          onChange={(fullWidth) => onChange({ fullWidth })}
        />
        <div className="grid gap-3 @xl:grid-cols-2">
          <SelectField
            label={t.leading}
            options={ICONS}
            value={props.leading ?? 'none'}
            onChange={(leading) => onChange({ leading })}
          />
          <SelectField
            label={t.trailing}
            options={ICONS}
            value={props.trailing ?? 'none'}
            onChange={(trailing) => onChange({ trailing })}
          />
        </div>
      </AdvancedControls>
    </>
  );
}

function PreviewIcon({ icon }: { icon: IconChoice | 'destructive' }) {
  if (icon === 'none') return null;
  const Icon =
    icon === 'add' ? Plus : icon === 'arrowForward' ? ArrowRight : CircleX;
  return <Icon size={18} aria-hidden="true" className="shrink-0" />;
}

export function ButtonFallback({ props }: { props: PlaygroundProps }) {
  const inactive = props.disabled || props.loading;
  const leading =
    props.leading && props.leading !== 'none'
      ? props.leading
      : props.variant === 'destructive'
        ? 'destructive'
        : 'none';
  return (
    <div className="w-full max-w-full overflow-x-auto p-1">
      <div className="flex w-max min-w-full justify-center">
        <KitButton
          variant={props.variant}
          size={props.size}
          disabled={inactive}
          aria-busy={props.loading || undefined}
          aria-label={props.loading ? props.label : undefined}
          className={cn(
            'shrink-0',
            props.fullWidth && 'min-w-full',
            inactive &&
              'bg-ip-sunken text-ip-text-disabled border-ip-border-subtle hover:bg-ip-sunken cursor-not-allowed shadow-none active:transform-none'
          )}
        >
          {props.loading ? (
            <span
              aria-hidden="true"
              className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
            />
          ) : (
            <>
              <PreviewIcon icon={leading} />
              <span>{props.label}</span>
              <PreviewIcon icon={props.trailing ?? 'none'} />
            </>
          )}
        </KitButton>
      </div>
    </div>
  );
}
