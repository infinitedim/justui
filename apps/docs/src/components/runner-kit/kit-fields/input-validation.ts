import type { KitInputRule } from './kit-fields.types';

const PROJECT_NAME = /^[a-z][a-z0-9_]*$/;
const EMAIL_LOCAL = /^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+$/i;
const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export function isKitInputValid(rule: KitInputRule, value: string): boolean {
  if (rule === 'none') return true;
  if (rule === 'project') return PROJECT_NAME.test(value);
  // Follow the native email field grammar and require a full domain.
  const [local, domain, extra] = value.split('@');
  if (!local || !domain || extra !== undefined || !EMAIL_LOCAL.test(local)) {
    return false;
  }
  const labels = domain.split('.');
  return (
    labels.length > 1 &&
    (labels.at(-1)?.length ?? 0) >= 2 &&
    labels.every((label) => DOMAIN_LABEL.test(label))
  );
}
