import { type RefObject, useLayoutEffect, useState } from 'react';

export interface Overflow {
  readonly start: boolean;
  readonly end: boolean;
}

const NONE: Overflow = { start: false, end: false };

/** On which sides of a sideways scroll box something is still out of sight. */
export function useOverflow(box: RefObject<HTMLElement | null>): Overflow {
  const [hidden, setHidden] = useState(NONE);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) {
      return;
    }
    const measure = () => {
      const rest = element.scrollWidth - element.clientWidth - element.scrollLeft;
      const next = { start: element.scrollLeft > 1, end: rest > 1 };
      setHidden((now) => (now.start === next.start && now.end === next.end ? now : next));
    };
    measure();
    element.addEventListener('scroll', measure, { passive: true });
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    watch?.observe(element);
    for (const child of element.children) {
      watch?.observe(child);
    }
    return () => {
      element.removeEventListener('scroll', measure);
      watch?.disconnect();
    };
  }, [box]);
  return hidden;
}

/** Marks for the fading edges, see `[data-more-start]` in the style sheets. */
export const moreMarks = ({ start, end }: Overflow) => ({
  'data-more-start': start || undefined,
  'data-more-end': end || undefined,
});
