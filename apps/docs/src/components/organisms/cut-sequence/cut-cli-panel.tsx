'use client';

// Client leaf: CLI command bar, landed file tree, and highlighted Dart code.
import { FilePlus, Folder } from 'lucide-react';
import { cn } from '@/lib/helpers/cn';
import {
  getCutDartLines,
  getCutDartPath,
  tokenizeDartLine,
} from '@/lib/helpers/dart-highlight';
import type { DartTokenKind } from '@/lib/types/dart-highlight';
import { formatMessage } from '@/lib/helpers/format-message';
import { partDir, partMainFile } from '@/lib/helpers/parts';
import type { CutCliPanelProps } from './cut-sequence.types';

const TOKEN_CLASSES = {
  error: 'text-syn-keyword font-medium',
  warning: 'text-syn-type font-medium',
  success: 'text-syn-string',
  secondary: 'text-ip-text-secondary',
  plain: '',
} satisfies Record<DartTokenKind, string>;

function CutCodeViewer({
  cutView,
  codeEmpty,
  codeRef,
}: Pick<CutCliPanelProps, 'cutView' | 'codeEmpty' | 'codeRef'>) {
  const path = cutView ? getCutDartPath(cutView) : '';
  const lines = cutView ? getCutDartLines(cutView) : null;
  return (
    <div className="border-ip-border-subtle min-w-0 border-t px-5 pt-4 pb-5">
      <div className="text-ip-text-secondary truncate font-mono text-xs/4.5">
        {path}
      </div>
      <div
        ref={codeRef}
        className="text-ip-text-primary mt-3 min-h-55 font-mono text-[13px]/5.5"
      >
        {lines ? (
          lines.map((line, index) => (
            <div key={index} className="flex gap-3.5">
              <span className="text-ip-text-tertiary w-4 shrink-0 text-right tabular-nums select-none">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1 wrap-anywhere whitespace-pre-wrap">
                {tokenizeDartLine(line).map((tok, tokIndex) => (
                  <span key={tokIndex} className={TOKEN_CLASSES[tok.kind]}>
                    {tok.text}
                  </span>
                ))}
              </span>
            </div>
          ))
        ) : (
          <div className="text-ip-text-tertiary">{codeEmpty}</div>
        )}
      </div>
    </div>
  );
}

/** Right-hand CLI panel with command bar, file tree, and Dart usage snippet. */
export function CutCliPanel({
  cliRef,
  codeRef,
  command,
  busy,
  dealLabel,
  codeEmpty,
  cutViewA,
  rows,
  cutCur,
  cutView,
  onRedeal,
  onPick,
}: CutCliPanelProps) {
  return (
    <div
      ref={cliRef}
      className="bg-ip-sunken flex min-w-0 flex-[1_1_400px] flex-col overflow-hidden rounded-[16px]"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 pt-3.5 pr-3.5 pb-2.5 pl-5">
        <code className="text-ip-text-primary flex min-w-0 flex-[1_1_200px] items-center overflow-hidden font-mono text-[15px]/6 whitespace-nowrap">
          <span className="text-ip-text-tertiary">$&nbsp;</span>
          <span>{command}</span>
          <span
            aria-hidden="true"
            className="bg-ip-text-primary ml-0.5 h-4.5 w-2 shrink-0"
          />
        </code>
        <button
          type="button"
          onClick={onRedeal}
          disabled={busy}
          className="border-ip-border-control bg-ip-canvas text-ip-text-primary hover:bg-ip-selection min-h-7 cursor-pointer rounded-[8px] border px-3 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-60"
        >
          {dealLabel}
        </button>
      </div>
      <div className="min-h-52.5 px-5 pt-2 pb-4.5 font-mono text-sm/7">
        <div className="text-ip-text-secondary flex items-center gap-2">
          <Folder size={14} aria-hidden="true" className="shrink-0" />
          <span>lib/widgets/</span>
        </div>
        {rows.map((slug) => {
          const folder = `${partDir(slug).replace(/^lib\/widgets\//, '')}/`;
          const file = partMainFile(slug);
          const selected = slug !== cutCur && cutView === slug;
          return (
            <button
              key={slug}
              type="button"
              data-cut-row={slug}
              aria-current={selected ? 'true' : undefined}
              onClick={() => onPick(slug)}
              aria-label={formatMessage(cutViewA, { file })}
              className={cn(
                'text-ip-text-primary -mx-2 flex h-7 w-[calc(100%+16px)] cursor-pointer items-center gap-2 overflow-hidden rounded-[6px] border-0 px-2 pl-7.5 text-left whitespace-nowrap transition-[opacity,background-color] duration-200',
                selected
                  ? 'bg-ip-selection'
                  : 'hover:bg-ip-selection/60 bg-transparent',
                slug === cutCur ? 'opacity-0' : 'opacity-100'
              )}
            >
              <FilePlus size={14} aria-hidden="true" className="shrink-0" />
              <span className="min-w-0 truncate">
                <span className="font-normal">{folder}</span>
                <span className="font-medium">{file}</span>
              </span>
            </button>
          );
        })}
      </div>
      <CutCodeViewer
        cutView={cutView}
        codeEmpty={codeEmpty}
        codeRef={codeRef}
      />
    </div>
  );
}
