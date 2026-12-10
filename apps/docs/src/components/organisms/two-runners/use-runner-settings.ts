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
const REPEAT_ANNOUNCEMENT_DELAY = 100;

type NoticeKind = 'warning' | 'saved' | 'removed';

export function useRunnerSettings(gridRef: RefObject<HTMLDivElement | null>) {
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [showSaved, setShowSaved] = useState(false);
  const [notice, setNotice] = useState<NoticeKind | null>(null);
  const saved = useRef(INITIAL_DRAFT);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const repeatSaved = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );

  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(repeatSaved.current);
    },
    []
  );

  function announce(kind: NoticeKind | null) {
    clearTimeout(repeatSaved.current);
    setNotice(kind);
  }

  function hideSaved() {
    clearTimeout(repeatSaved.current);
    setShowSaved(false);
    setNotice((current) => (current === 'saved' ? null : current));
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
      hideSaved();
      return;
    }
    saved.current = draft;
    setShowSaved(true);
    if (notice === 'saved') {
      // Clear the live text before reinserting an identical announcement.
      announce(null);
      repeatSaved.current = setTimeout(
        () => setNotice('saved'),
        REPEAT_ANNOUNCEMENT_DELAY
      );
    } else {
      announce('saved');
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const active = document.activeElement;
      if (
        active?.matches('[data-spine=toast], [data-part=toast]') &&
        gridRef.current?.contains(active)
      ) {
        form.querySelector<HTMLButtonElement>('[data-part=button]')?.focus();
      }
      hideSaved();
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
