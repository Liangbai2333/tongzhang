import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** The last answer from the system, so components mounted later start with the real value. */
let known: boolean | null = null;

export function useReducedMotion() {
  // Until the system answers, assume motion is reduced (the safe default).
  const [reduced, setReduced] = useState(known ?? true);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        known = value;
        if (active) setReduced(value);
      })
      .catch(() => {
        /* Keep motion disabled if the system preference cannot be read. */
      });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      known = value;
      setReduced(value);
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}
