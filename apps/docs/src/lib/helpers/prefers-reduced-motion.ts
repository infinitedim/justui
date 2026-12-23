import { REDUCED_MOTION_QUERY } from '@/lib/constants/reduced-motion';

/** Reads the reduced-motion preference outside React (event handlers). */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
}
