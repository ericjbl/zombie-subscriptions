import { animate, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

/** Animates an integer toward `target` over 0.6s. Jumps instantly under reduced motion. */
export function useCountUp(target: number): number {
  const reduce = useReducedMotion();
  const [value, setValue] = useState(target);
  const current = useRef(target);

  useEffect(() => {
    if (reduce || current.current === target) {
      current.current = target;
      setValue(target);
      return undefined;
    }
    const controls = animate(current.current, target, {
      duration: 0.6,
      ease: 'easeOut',
      onUpdate: (v) => {
        current.current = v;
        setValue(Math.round(v));
      },
      onComplete: () => {
        current.current = target;
        setValue(target);
      },
    });
    return () => controls.stop();
  }, [target, reduce]);

  return value;
}
