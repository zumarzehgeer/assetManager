import { localDate, type DateString } from '@asset-manager/core';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** Just after the next midnight here. */
const untilTomorrow = () => {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return midnight.getTime() - now.getTime() + 1000;
};

/** Today's date, updated at midnight and when you come back to the app, maybe days later. */
export function useToday(): DateString {
  const [today, setToday] = useState(() => localDate(new Date()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      setToday(localDate(new Date()));
      clearTimeout(timer);
      timer = setTimeout(update, untilTomorrow());
    };
    timer = setTimeout(update, untilTomorrow());
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') update();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, []);

  return today;
}
