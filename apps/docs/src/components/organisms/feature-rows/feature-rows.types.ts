import type { Locale } from '@/lib/types/i18n';

export interface FeatureRowsProps {
  lang: Locale;
}

export interface TextWipeProps {
  onPaper: string;
  onInk: string;
  save: string;
  saveDraft: string;
  showInk: boolean;
}

export interface StageCopy {
  checksumVerified: string;
  sourceTitle: string;
  sourceBody: string;
  dryRunNote: string;
  diffNote: string;
  textTitle: string;
  textBody: string;
  surfaceColumn: string;
  textColumn: string;
  onPaper: string;
  onInk: string;
  save: string;
  saveDraft: string;
}

export interface WhatYouGetStageProps {
  filePath: string;
  copy: StageCopy;
}
