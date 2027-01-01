import { prefersReducedMotion } from '@/lib/helpers/prefers-reduced-motion';

export const DISCLOSURE_DURATION_MS = 200;
export const DISCLOSURE_EASING = 'cubic-bezier(0.16, 1, 0.3, 1)';

function readStartFrame(
  isCurrentlyOpen: boolean,
  content: HTMLElement
): Keyframe {
  if (!isCurrentlyOpen) {
    return { height: '0px', opacity: '0', transform: 'translateY(-4px)' };
  }
  const current = getComputedStyle(content);
  return {
    height: `${content.getBoundingClientRect().height}px`,
    opacity: current.opacity,
    transform:
      current.transform !== 'none' ? current.transform : 'translateY(0)',
  };
}

/** Runs a 200ms height/opacity/translate disclosure animation when motion is allowed. */
export function animateDisclosure(options: {
  content: HTMLElement | null;
  isOpening: boolean;
  isCurrentlyOpen: boolean;
  activeAnimation: Animation | null;
  onFinish: () => void;
}): Animation | null {
  const { content, isOpening, isCurrentlyOpen, activeAnimation, onFinish } =
    options;
  if (!content || prefersReducedMotion() || !content.animate) return null;
  const startFrame = readStartFrame(isCurrentlyOpen, content);
  activeAnimation?.cancel();
  const endFrame: Keyframe = isOpening
    ? {
        height: `${content.scrollHeight}px`,
        opacity: '1',
        transform: 'translateY(0)',
      }
    : { height: '0px', opacity: '0', transform: 'translateY(-4px)' };
  content.style.overflow = 'hidden';
  const animation = content.animate([startFrame, endFrame], {
    duration: DISCLOSURE_DURATION_MS,
    easing: DISCLOSURE_EASING,
  });
  animation.onfinish = () => {
    content.style.overflow = '';
    onFinish();
  };
  return animation;
}
