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

function useRunnerNotice() {
  const [notice, setNotice] = useState<NoticeKind | null>(null);
  const repeatNotice = useRef<{
    kind: NoticeKind;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

  useEffect(() => () => clearTimeout(repeatNotice.current?.timer), []);

  function announce(kind: NoticeKind | null) {
    clearTimeout(repeatNotice.current?.timer);
    repeatNotice.current = null;
    if (kind === null || kind !== notice) {
      setNotice(kind);
      return;
    }

    // Clear the live text before reinserting an identical announcement.
    setNotice(null);
    repeatNotice.current = {
      kind,
      timer: setTimeout(() => {
        repeatNotice.current = null;
        setNotice(kind);
      }, REPEAT_ANNOUNCEMENT_DELAY),
    };
  }

  function clearSavedNotice() {
    if (repeatNotice.current?.kind === 'saved') {
      clearTimeout(repeatNotice.current.timer);
      repeatNotice.current = null;
    }
    setNotice((current) => (current === 'saved' ? null : current));
  }

  return { notice, announce, clearSavedNotice };
}

export function useRunnerSettings(gridRef: RefObject<HTMLDivElement | null>) {
  const [draft, setDraft] = useState(INITIAL_DRAFT);
  const [showSaved, setShowSaved] = useState(false);
  const { notice, announce, clearSavedNotice } = useRunnerNotice();
  const saved = useRef(INITIAL_DRAFT);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function hideSaved() {
    setShowSaved(false);
    clearSavedNotice();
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
