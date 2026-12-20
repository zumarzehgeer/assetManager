/**
 * How often something may be tried (plan section 8). Counts live in this process's memory:
 * right for one server, and a restart forgets them. More than one server needs a shared store.
 */
import { ApiFailure } from '../errors';

const HOUR = 60 * 60 * 1000;
const QUARTER_HOUR = HOUR / 4;

const rule = (key: string, max: number, windowMs: number) => ({ key, max, windowMs });
export type Rule = ReturnType<typeof rule>;

export const LIMITS = {
  loginEmail: (email: string) => rule(`login:${email}`, 5, QUARTER_HOUR),
  loginAddress: (ip: string) => rule(`login-ip:${ip}`, 100, QUARTER_HOUR),
  ownPassword: (userId: string) => rule(`password:${userId}`, 5, QUARTER_HOUR),
  /** Codes that confirm an email, whether sent at signup or again. */
  confirmationCode: (email: string) => rule(`verify:${email}`, 3, HOUR),
  resetCode: (email: string) => rule(`reset:${email}`, 3, HOUR),
  /** Not in the plan: stops one address having codes sent to very many others. */
  mailAddress: (ip: string) => rule(`mail-ip:${ip}`, 100, HOUR),
  resetTries: (ip: string) => rule(`reset-ip:${ip}`, 100, HOUR),
};

export function createLimiter() {
  const windows = new Map<string, { count: number; until: number }>();
  let sweptAt = 0;

  const current = ({ key, windowMs }: Rule, now: number) => {
    let window = windows.get(key);
    if (!window || window.until <= now) {
      window = { count: 0, until: now + windowMs };
      windows.set(key, window);
    }
    return window;
  };

  return {
    /** Counts one try against every rule, or against none if any of them is used up. */
    take(...rules: Rule[]) {
      const now = Date.now();
      // Looked at before anything is stored, so refused requests can't grow the map.
      for (const { key, max } of rules) {
        const window = windows.get(key);
        if (window && window.until > now && window.count >= max) {
          const seconds = Math.ceil((window.until - now) / 1000);
          throw new ApiFailure(429, 'rate_limited', 'Too many tries. Wait and try again.', seconds);
        }
      }
      // Forget finished windows now and then; not on every try, as it reads them all.
      if (windows.size >= 10_000 && now - sweptAt >= 60_000) {
        sweptAt = now;
        for (const [k, w] of windows) if (w.until <= now) windows.delete(k);
      }
      for (const r of rules) current(r, now).count += 1;
    },
    /** How many windows are remembered. */
    get size() {
      return windows.size;
    },
    /** Takes back a try that turned out fine, where only failures count. */
    giveBack(...rules: Rule[]) {
      for (const { key } of rules) {
        const window = windows.get(key);
        if (window && window.count > 0) window.count -= 1;
      }
    },
    clear({ key }: Rule) {
      windows.delete(key);
    },
  };
}

export type Limiter = ReturnType<typeof createLimiter>;
