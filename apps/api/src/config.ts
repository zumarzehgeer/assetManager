/** Settings from the environment, checked once at startup so a mistake fails loudly. */
import { configResponseSchema } from '@asset-manager/contracts';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  MIN_APP_VERSION: configResponseSchema.shape.minAppVersion.default('0.0.0'),
});

export type Config = z.infer<typeof envSchema>;

export function loadConfig(env: Record<string, string | undefined>): Config {
  const parsed = envSchema.safeParse(env);
  if (parsed.success) return parsed.data;
  // Names the variables, never their values: one of them holds a password.
  const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
  throw new Error(`Check these environment variables: ${names}`);
}
