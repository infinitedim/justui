'use client';

// Client leaf: provides stable field IDs and controlled input behavior for the form demo.
import { useId } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { GuidesDictionary } from '@/lib/constants/guides-translations';
import { cn } from '@/lib/helpers/cn';

export const VALIDATION_STATES = ['idle', 'error', 'valid'] as const;
export type ValidationState = (typeof VALIDATION_STATES)[number];

interface EmailFieldRowProps {
  state: ValidationState;
  t: GuidesDictionary['formValidation'];
}

export function EmailFieldRow({ state, t }: EmailFieldRowProps) {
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

export function TermsFieldRow({
  isError,
  isValid,
  onChange,
  t,
}: TermsFieldRowProps) {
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

export function RoleFieldRow({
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
