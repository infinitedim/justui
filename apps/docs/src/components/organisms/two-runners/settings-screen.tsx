import { KitButton } from '@/components/runner-kit/kit-actions';
import { KitInput } from '@/components/runner-kit/kit-fields';
import { KitSlider } from '@/components/runner-kit/kit-range';
import { KitCheckbox, KitSwitch } from '@/components/runner-kit/kit-selection';
import { KitCard, KitToast } from '@/components/runner-kit/kit-surfaces';
import { cn } from '@/lib/helpers/cn';
import { kitLabel } from '@/lib/constants/kit-classes';
import type { SettingsScreenProps } from './two-runners.types';

const separator =
  'border-b-(length:--ip-separator-width) border-(--ip-part-separator)';

function SettingRow({
  label,
  first = false,
  checked,
  onChange,
}: {
  label: string;
  first?: boolean;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div
      data-part="switch"
      className={cn(
        'neo:py-3 flex items-center justify-between gap-4 py-[11px]',
        separator,
        first && 'mt-4 border-t-(length:--ip-separator-width)'
      )}
    >
      <span aria-hidden="true" className={kitLabel}>
        {label}
      </span>
      <KitSwitch
        label={label}
        hideLabel
        checked={checked}
        onCheckedChange={onChange}
        className="min-h-6"
      />
    </div>
  );
}

function SettingsActions({
  kit,
  copy,
  onCancel,
  onRemoveDevice,
}: Pick<SettingsScreenProps, 'kit' | 'copy' | 'onCancel' | 'onRemoveDevice'>) {
  return (
    <div className="neo:mt-5 mt-4 flex flex-wrap items-center justify-between gap-3">
      <KitButton
        variant="destructive"
        onClick={onRemoveDevice}
        className="min-h-6"
      >
        {copy.removeDevice}
      </KitButton>
      <div className="ml-auto flex flex-wrap justify-end gap-3">
        <KitButton variant="secondary" onClick={onCancel}>
          {kit.cancel}
        </KitButton>
        <KitButton
          type="submit"
          data-part="button"
          className="max-[960px]:min-h-11"
        >
          {kit.save}
        </KitButton>
      </div>
    </div>
  );
}

function SettingsToasts({
  kit,
  copy,
  draft,
  showSaved,
}: Pick<SettingsScreenProps, 'kit' | 'copy' | 'draft' | 'showSaved'>) {
  return (
    <div className="flex flex-col items-end gap-3">
      {!draft.digest && (
        <KitToast
          tone="warning"
          title={copy.digestOffTitle}
          body={copy.digestOffBody}
          size="md"
          announce={false}
        />
      )}
      {showSaved && (
        <div className="w-full max-w-75" data-part="toast" tabIndex={-1}>
          <KitToast
            title={kit.saved}
            body={kit.notifSaved}
            size="md"
            announce={false}
          />
        </div>
      )}
    </div>
  );
}

export function SettingsScreen(props: SettingsScreenProps) {
  const { kit, copy, draft, onChange, onCancel, onSave, onRemoveDevice } =
    props;
  return (
    <>
      <div data-part="card" className="w-full" tabIndex={-1}>
        <KitCard
          title={kit.notifications}
          description={kit.notificationsBody}
          size="md"
          className="max-w-none"
        >
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              onSave(event.currentTarget);
            }}
          >
            <SettingRow
              first
              label={kit.productUpdates}
              checked={draft.updates}
              onChange={(value) => onChange('updates', value)}
            />
            <SettingRow
              label={kit.weeklyDigest}
              checked={draft.digest}
              onChange={(value) => onChange('digest', value)}
            />
            <div data-part="slider">
              <KitSlider
                label={kit.alertVolume}
                value={draft.volume}
                onValueChange={(value) => onChange('volume', value)}
                className="neo:[&>input]:h-7 mt-3.5 gap-1.5"
              />
            </div>
            <div data-part="input">
              <KitInput
                label={kit.sendTo}
                value={draft.email}
                onValueChange={(value) => onChange('email', value)}
                rule="email"
                type="email"
                errorMessage={kit.badEmail}
                className="mt-2 [&>label]:leading-4"
              />
            </div>
            <div data-part="checkbox" className="mt-3">
              <KitCheckbox
                label={kit.remember}
                checked={draft.remember}
                onCheckedChange={(value) => onChange('remember', value)}
                className="min-h-6"
              />
            </div>
            <SettingsActions
              kit={kit}
              copy={copy}
              onCancel={onCancel}
              onRemoveDevice={onRemoveDevice}
            />
          </form>
        </KitCard>
      </div>
      <SettingsToasts {...props} />
    </>
  );
}
