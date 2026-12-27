/** Typing the PIN that is set: the right one needs no button, and wrong ones are limited. */
import { useEffect, useRef, useState } from 'react';

import { afterWrong, clearTries, MIN_PIN, NO_TRIES, readTries, saveTries, type Tries } from './pin';

const TICK_MS = 1000;

/** In tens of seconds, then minutes, so a screen reader isn't told of every second. */
const waitText = (ms: number) => {
  const seconds = Math.ceil(ms / 10_000) * 10;
  return seconds <= 60 ? `${seconds} seconds` : `${Math.ceil(ms / 60_000)} minutes`;
};

export function usePinEntry(matches: (pin: string) => boolean, onRight: () => void) {
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<string>();
  /** How much longer to wait before typing again, in milliseconds. */
  const [left, setLeft] = useState(0);
  const tries = useRef<Tries>(NO_TRIES);
  /** The wrong PIN counted last. Deleting it a digit at a time is still that one guess. */
  const counted = useRef('');
  const waiting = left > 0;

  const empty = () => {
    counted.current = '';
    setTyped('');
  };

  /** Stops the typing until the wait is over. */
  const block = (end: number) => {
    setLeft(end - Date.now());
    empty();
    setProblem(undefined);
  };

  // What was counted before the app was last closed.
  const [start] = useState(() => (saved: Tries) => {
    if (saved.wrong <= tries.current.wrong) return;
    tries.current = saved;
    if (saved.until > Date.now()) block(saved.until);
  });
  useEffect(() => {
    let live = true;
    void readTries(Date.now()).then((saved) => live && start(saved));
    return () => {
      live = false;
    };
  }, [start]);

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => {
      // By the clock, as timers stop in the background, but never longer if the clock goes back.
      const byClock = tries.current.until - Date.now();
      setLeft((last) => Math.max(0, Math.min(last - TICK_MS, byClock)));
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [waiting]);

  /** Counts what is typed as a wrong PIN, once. True if that was one too many. */
  const wrong = () => {
    if (counted.current.startsWith(typed)) return false;
    counted.current = typed;
    tries.current = afterWrong(tries.current, Date.now());
    void saveTries(tries.current);
    if (tries.current.until === 0) return false;
    block(tries.current.until);
    return true;
  };

  /** It was you, whether by the PIN or by the phone's own check. */
  const pass = () => {
    tries.current = NO_TRIES;
    void clearTries();
    onRight();
  };

  return {
    typed,
    problem:
      problem ??
      (waiting ? `Too many wrong PINs. Wait ${waitText(left)} and try again.` : undefined),
    setProblem,
    waiting,
    pass,
    change(next: string) {
      if (waiting) return;
      // The right PIN opens as it is finished, so changing what was typed is another guess.
      if (typed.length >= MIN_PIN && !next.startsWith(typed) && wrong()) return;
      if (next) setTyped(next);
      else empty();
      setProblem(undefined);
      if (matches(next)) pass();
    },
    /** The button: what is typed isn't the PIN, or it would have opened already. */
    submit() {
      if (waiting || wrong()) return;
      empty();
      setProblem("That PIN isn't right.");
    },
  };
}
