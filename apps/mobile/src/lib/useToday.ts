import { localDate, type DateString } from '@asset-manager/core';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Today's date, updated when you come back to the app, which may be a day later. */
export function useToday(): DateString {
  const [today, setToday] = useState(() => localDate(new Date()));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(localDate(new Date()));
    });
    return () => subscription.remove();
  }, []);

  return today;
}
