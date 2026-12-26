/** Settings from the environment, checked once at startup so a mistake fails loudly. */
import { configResponseSchema } from '@asset-manager/contracts';
import { z } from 'zod';

/** How the example file's secret starts. It is public, so production refuses it. */
const EXAMPLE_SECRET = 'local_dev_only';

/** A host that fills in every setting leaves unused ones empty: that means not set. */
const blankIsUnset = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const fields = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  MIN_APP_VERSION: configResponseSchema.shape.minAppVersion.default('0.0.0'),
  /** Signs access tokens and hashes emailed codes. */
  JWT_SECRET: z.string().min(32),
  /** Proxies in front of the server, so limits count the caller's address and not theirs. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  /** Without these, emails are written to the log instead of sent. */
  RESEND_API_KEY: blankIsUnset(z.string().min(1)),
  EMAIL_FROM: blankIsUnset(z.string().min(3)),
  /** Where crash reports go. Without it the server reports nothing. */
  SENTRY_DSN: blankIsUnset(z.url()),
  /** Lets deleting an account also delete its customer at RevenueCat. */
  REVENUECAT_SECRET_KEY: blankIsUnset(z.string().min(1)),
  /** Shown on the page for deleting an account, for people who can't sign in. */
  SUPPORT_EMAIL: blankIsUnset(z.email()),
  /** Named on that page, as Google Play asks. */
  DEVELOPER_NAME: blankIsUnset(z.string().trim().min(1).max(100)),
});

const envSchema = fields.superRefine((env, ctx) => {
  if (env.NODE_ENV !== 'production') return;
  const bad = (path: string) => ctx.addIssue({ code: 'custom', path: [path], message: 'required' });
  if (env.JWT_SECRET.startsWith(EXAMPLE_SECRET)) bad('JWT_SECRET');
  if (!env.RESEND_API_KEY) bad('RESEND_API_KEY');
  if (!env.EMAIL_FROM) bad('EMAIL_FROM');
  if (!env.REVENUECAT_SECRET_KEY) bad('REVENUECAT_SECRET_KEY');
});

export type Config = z.infer<typeof envSchema>;

export function loadConfig(env: Record<string, string | undefined>): Config {
  const parsed = envSchema.safeParse(env);
  if (parsed.success) return parsed.data;
  // Names the variables, never their values: one of them holds a password.
  const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
  throw new Error(`Check these environment variables: ${names}`);
}
