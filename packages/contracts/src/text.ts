import type { z } from 'zod';

/** Postgres can't store the NUL character, so it is refused here and not by a failed write. */
export const storable = (text: z.ZodString) =>
  text.refine((v) => !v.includes('\0'), 'has a NUL character');
