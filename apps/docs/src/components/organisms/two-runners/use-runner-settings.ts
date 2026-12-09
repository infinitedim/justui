import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { isKitInputValid } from '@/components/runner-kit/kit-fields/input-validation';
import type { RunnerChange, RunnerDraft } from './two-runners.types';

const INITIAL_DRAFT: RunnerDraft = {
  updates: true,
  digest: true,
  volume: 60,
  email: 'team@example.com',
  remember: true,
};
const SAVED_DURATION = 4000;

type NoticeKind = 'warning' | 'saved' | 'removed';

export function useRunnerSettings(gridRef: RefObject<HTMLDivElement | null>) {
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [showSaved, setShowSaved] = useState(false);
  const [notice, setNotice] = useState<{
    kind: NoticeKind;
    revision: number;
  } | null>(null);
  const saved = useRef(INITIAL_DRAFT);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function announce(kind: NoticeKind | null) {
    setNotice(
      (current) => kind && { kind, revision: (current?.revision ?? 0) + 1 }
    );
  }

  const onChange: RunnerChange = (key, value) => {
    setDraft((previous) => ({ ...previous, [key]: value }));
    if (key === 'digest') announce(value ? null : 'warning');
  };

  function onCancel() {
    setDraft(saved.current);
    if (draft.digest !== saved.current.digest) {
      announce(saved.current.digest ? null : 'warning');
    }
  }

  function onRemoveDevice() {
    saved.current = { ...saved.current, remember: false };
    setDraft((previous) => ({ ...previous, remember: false }));
    announce('removed');
  }

  function onSave(form: HTMLFormElement) {
    if (!isKitInputValid('email', draft.email)) {
      form.querySelector<HTMLInputElement>('input[type=email]')?.focus();
      clearTimeout(timer.current);
      setShowSaved(false);
      setNotice((current) => (current?.kind === 'saved' ? null : current));
      return;
    }
    saved.current = draft;
    setShowSaved(true);
    announce('saved');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const active = document.activeElement;
      if (
        active?.matches('[data-spine=toast], [data-part=toast]') &&
        gridRef.current?.contains(active)
      ) {
        form.querySelector<HTMLButtonElement>('[data-part=button]')?.focus();
      }
      setShowSaved(false);
      setNotice((current) => (current?.kind === 'saved' ? null : current));
    }, SAVED_DURATION);
  }

  return {
    draft,
    showSaved,
    notice,
    onChange,
    onCancel,
    onSave,
    onRemoveDevice,
  };
}
