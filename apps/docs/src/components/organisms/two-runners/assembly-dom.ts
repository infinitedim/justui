import { ASM_PARTS, type AssemblyPart } from './assembly-geometry';

export function readAssemblyPart(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  const node = target.closest<HTMLElement>('[data-part], [data-spine]');
  const part = node?.dataset.part ?? node?.dataset.spine;
  return ASM_PARTS.find((candidate) => candidate === part) ?? null;
}

export function findPart(column: Element | null, part: AssemblyPart) {
  return column?.querySelector<HTMLElement>(`[data-part="${part}"]`) ?? null;
}

export function partTarget(anchor: HTMLElement, part: AssemblyPart) {
  switch (part) {
    case 'checkbox':
    case 'switch':
      return anchor.querySelector('label') ?? anchor;
    case 'input':
    case 'slider':
      return anchor.querySelector('input') ?? anchor;
    case 'button':
    case 'card':
    case 'toast':
      return anchor;
  }
}
