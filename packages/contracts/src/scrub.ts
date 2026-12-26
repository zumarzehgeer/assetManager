/**
 * What crash reports may carry (plan section 8: "Sentry is set up without personal data").
 * The app and the server both run every report through this before it leaves.
 *
 * What it cannot do: a name typed into an error message by our own code ("Asset 'Dad's flat' was
 * not found") has no pattern to find it. Error messages here must never quote a name or an entry.
 */

/** Emails, tokens and figures of four or more digits are replaced; the kind of error and where it came from stay. */
export function redactText(text: string): string {
  return (
    text
      .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[email]')
      .replace(/\bBearer\s+\S+/gi, 'Bearer [token]')
      .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]*/g, '[token]')
      // Small numbers (a line, a status, an error code) help find the fault and say nothing about money.
      .replace(/\d[\d,.]{2,}\d/g, '[number]')
  );
}

interface Frame {
  vars?: unknown;
  abs_path?: unknown;
}
interface Stack {
  frames?: Frame[];
}

/** The parts of a Sentry event that matter here, so neither SDK's types are needed. */
export interface ReportLike {
  message?: string;
  user?: unknown;
  request?: unknown;
  extra?: unknown;
  breadcrumbs?: unknown;
  server_name?: string;
  tags?: unknown;
  transaction?: unknown;
  modules?: unknown;
  logentry?: { message?: string; formatted?: string };
  exception?: { values?: { type?: string; value?: string; stacktrace?: Stack }[] };
  threads?: { values?: { stacktrace?: Stack }[] };
  contexts?: Record<string, unknown>;
}

/** Keeps the file and line of each frame; drops the values held in it and where the file sat on disk. */
function cleanStack<S extends Stack>(stack: S | undefined): S | undefined {
  if (!stack?.frames) return stack;
  return {
    ...stack,
    frames: stack.frames.map((frame) => {
      const { vars: _vars, abs_path: _path, ...rest } = frame;
      return rest;
    }),
  };
}

/** Keeps the error's type and stack; drops who and what it was about. */
export function scrubReport<T extends ReportLike>(report: T): T {
  const kept: ReportLike = { ...report };
  delete kept.user;
  delete kept.request;
  delete kept.extra;
  delete kept.breadcrumbs;
  delete kept.server_name;
  delete kept.tags;
  delete kept.transaction;
  delete kept.modules;
  if (kept.message) kept.message = redactText(kept.message);
  if (kept.logentry) {
    const { message, formatted, ...rest } = kept.logentry;
    kept.logentry = {
      ...rest,
      ...(message === undefined ? {} : { message: redactText(message) }),
      ...(formatted === undefined ? {} : { formatted: redactText(formatted) }),
    };
  }
  if (kept.exception?.values) {
    kept.exception = {
      ...kept.exception,
      values: kept.exception.values.map((v) => {
        const stacktrace = cleanStack(v.stacktrace);
        return {
          ...v,
          ...(v.value === undefined ? {} : { value: redactText(v.value) }),
          ...(stacktrace === undefined ? {} : { stacktrace }),
        };
      }),
    };
  }
  if (kept.threads?.values) {
    kept.threads = {
      ...kept.threads,
      values: kept.threads.values.map((t) => {
        const stacktrace = cleanStack(t.stacktrace);
        return { ...t, ...(stacktrace === undefined ? {} : { stacktrace }) };
      }),
    };
  }
  if (kept.contexts) {
    // The phone's model and system version help; its name, and anything an app adds, don't.
    const allowed: Record<string, unknown> = {};
    for (const key of ['device', 'os', 'app', 'runtime']) {
      if (kept.contexts[key] !== undefined) allowed[key] = kept.contexts[key];
    }
    kept.contexts = allowed;
  }
  return kept as T;
}
