import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * The phone's "remove animations" setting, or `null` while it is still being read.
 * Use this when an animation would start on mount, so it never plays before the answer is known.
 */
export function useReduceMotionSetting(): boolean | null {
  const [reduce, setReduce] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (mounted) setReduce(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  return reduce;
}

/** True when the phone's "remove animations" setting is on. False while it is being read. */
export function useReduceMotion(): boolean {
  return useReduceMotionSetting() ?? false;
}
