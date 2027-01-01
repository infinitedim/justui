'use client';

// Client leaf: switches between idle, error, and valid form validation states.
import { useState, type FormEvent } from 'react';
import { Volume2 } from 'lucide-react';
import { ChoiceField } from '@/components/docs/playground/choice-fields';
import { getGuidesDictionary } from '@/lib/helpers/guides-translations';
import type { Locale } from '@/lib/types';
import {
  EmailFieldRow,
  RoleFieldRow,
  TermsFieldRow,
  VALIDATION_STATES,
  type ValidationState,
} from './form-validation-fields';

export interface FormValidationDemoProps {
  lang?: Locale;
}

/** Interactive state switcher demonstrating accessible form validation patterns. */
export function FormValidationDemo({ lang = 'en' }: FormValidationDemoProps) {
  const [state, setState] = useState<ValidationState>('idle');
  const [role, setRole] = useState<'member' | 'admin'>('member');
  const t = getGuidesDictionary(lang).formValidation;

  const isError = state === 'error';
  const isValid = state === 'valid';
  const announcement = isError
    ? t.errorAnnouncement
    : isValid
      ? t.validAnnouncement
      : t.idleAnnouncement;

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setState((prev) => (prev === 'error' ? 'valid' : 'error'));
  }

  return (
    <div
      role="region"
      aria-label={t.regionLabel}
      className="not-prose border-border-subtle my-6 flex flex-col gap-4 rounded-(--just-radius-md) border p-4"
    >
      <ChoiceField
        label={t.stateLabel}
        options={VALIDATION_STATES}
        value={state}
        onChange={setState}
        renderOption={(o) =>
          o === 'idle'
            ? t.idleLabel
            : o === 'error'
              ? t.errorLabel
              : t.validLabel
        }
        className="w-full sm:w-80"
      />
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <EmailFieldRow state={state} t={t} />
        <RoleFieldRow role={role} onChange={setRole} t={t} />
        <TermsFieldRow
          isError={isError}
          isValid={isValid}
          onChange={(checked) => setState(checked ? 'valid' : 'idle')}
          t={t}
        />
        <div>
          <button
            type="submit"
            className="just-press bg-primary-bg text-primary-fg border-primary-border inline-flex min-h-11 cursor-pointer items-center justify-center rounded-(--just-radius-md) border-(length:--just-border-width) px-5 text-sm font-medium shadow-sm"
          >
            {t.submitLabel}
          </button>
        </div>
      </form>
      <div
        role="status"
        aria-live="polite"
        aria-label={t.announcementLabel}
        className="border-border-subtle bg-sunken text-secondary flex items-start gap-2 rounded-(--just-radius-sm) border px-3 py-2 text-xs"
      >
        <Volume2 size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
        <span>{announcement}</span>
      </div>
    </div>
  );
}
