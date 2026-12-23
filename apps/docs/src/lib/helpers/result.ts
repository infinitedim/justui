import type { Result } from '@/lib/types/result';

/** A successful [Result]. */
export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

/** A failed [Result]. */
export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}
