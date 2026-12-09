import type { KitInputRule } from './kit-fields.types';

const RULES = {
  project: /^[a-z][a-z0-9_]*$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
} as const satisfies Record<KitInputRule, RegExp>;

export function isKitInputValid(rule: KitInputRule, value: string): boolean {
  return RULES[rule].test(value);
}
