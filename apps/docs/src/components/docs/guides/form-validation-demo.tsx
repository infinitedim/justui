'use client';

// Client leaf: switches between idle, error, and valid form validation states.
import { useId, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Volume2 } from 'lucide-react';
import { ChoiceField } from '@/components/docs/playground/choice-fields';
import type { GuidesDictionary } from '@/lib/constants/guides-translations';
import { cn } from '@/lib/helpers/cn';
import { getGuidesDictionary } from '@/lib/helpers/guides-translations';
import type { Locale } from '@/lib/types';

export interface FormValidationDemoProps {
  lang?: Locale;
}

const VALIDATION_STATES = ['idle', 'error', 'valid'] as const;
type ValidationState = (typeof VALIDATION_STATES)[number];

interface EmailFieldRowProps {
  state: ValidationState;
  t: GuidesDictionary['formValidation'];
}

function EmailFieldRow({ state, t }: EmailFieldRowProps) {
  const emailId = useId();
  const emailMsgId = useId();
  const isError = state === 'error';
  const isValid = state === 'valid';
  const emailValue = isError
    ? 'team-at-example'
    : isValid
      ? 'team@example.com'
      : '';
  const borderClass = isError
    ? 'border-error border-2'
    : isValid
      ? 'border-success border-2'
      : 'border-border-control border';
  const msgClass = isError
    ? 'text-error'
    : isValid
      ? 'text-success'
      : 'text-secondary';

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label
          htmlFor={emailId}
          className="text-foreground text-sm font-medium"
        >
          {t.emailLabel}
        </label>
        <span className="text-secondary text-xs">{t.previewHint}</span>
      </div>
      <input
        id={emailId}
        type="email"
        readOnly
        value={emailValue}
        placeholder={t.emailPlaceholder}
        aria-invalid={isError}
        aria-describedby={emailMsgId}
        className={cn(
          'bg-card text-foreground placeholder:text-tertiary min-h-11 w-full rounded-(--just-radius-md) px-3 text-sm',
          borderClass
        )}
      />
      <p
        id={emailMsgId}
        className={cn('inline-flex items-start gap-1.5 text-xs', msgClass)}
      >
        {isError ? (
          <AlertCircle
            size={14}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
        ) : isValid ? (
          <CheckCircle2
            size={14}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
        ) : null}
        <span>
          {isError ? t.emailError : isValid ? t.emailValid : t.emailHelper}
        </span>
      </p>
    </div>
  );
}

interface TermsFieldRowProps {
  isError: boolean;
  isValid: boolean;
  onChange: (checked: boolean) => void;
  t: GuidesDictionary['formValidation'];
}

function TermsFieldRow({ isError, isValid, onChange, t }: TermsFieldRowProps) {
  const termsId = useId();
  const termsMsgId = useId();
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={termsId}
        className="text-foreground inline-flex min-h-11 w-fit cursor-pointer items-center gap-2.5 text-sm"
      >
        <input
          id={termsId}
          type="checkbox"
          checked={isValid}
          onChange={(event) => onChange(event.currentTarget.checked)}
          aria-invalid={isError}
          aria-describedby={isError ? termsMsgId : undefined}
          className="accent-inverse size-4 cursor-pointer"
        />
        <span>{t.termsLabel}</span>
      </label>
      {isError ? (
        <p
          id={termsMsgId}
          className="text-error inline-flex items-start gap-1.5 text-xs"
        >
          <AlertCircle
            size={14}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span>{t.termsError}</span>
        </p>
      ) : null}
    </div>
  );
}

function RoleFieldRow({
  role,
  onChange,
  t,
}: {
  role: 'member' | 'admin';
  onChange: (value: 'member' | 'admin') => void;
  t: GuidesDictionary['formValidation'];
}) {
  const roleId = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={roleId} className="text-foreground text-sm font-medium">
        {t.roleLabel}
      </label>
      <select
        id={roleId}
        value={role}
        onChange={(event) =>
          onChange(event.currentTarget.value === 'admin' ? 'admin' : 'member')
        }
        className="border-border-control bg-card text-foreground min-h-11 w-full rounded-(--just-radius-md) border px-3 text-sm sm:w-56"
      >
        <option value="member">{t.roleMember}</option>
        <option value="admin">{t.roleAdmin}</option>
      </select>
    </div>
  );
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
