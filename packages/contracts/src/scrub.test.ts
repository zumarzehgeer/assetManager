import { describe, expect, it } from 'vitest';

import { redactText, scrubReport } from './scrub';

describe('redactText', () => {
  it('hides emails, tokens and figures, and keeps the rest readable', () => {
    expect(redactText('No account for me@example.com')).toBe('No account for [email]');
    expect(redactText('Bad header Bearer abc.def.ghi')).toBe('Bad header Bearer [token]');
    expect(redactText('jwt eyJhbGciOi.eyJzdWIiOi.sig failed')).toBe('jwt [token] failed');
    expect(redactText('Could not save 1,234.50 rupees for Rent')).toBe(
      'Could not save [number] rupees for Rent',
    );
    expect(redactText('Salary 90000 failed')).toBe('Salary [number] failed');
    expect(redactText('Cannot read properties of undefined')).toBe(
      'Cannot read properties of undefined',
    );
  });

  it('leaves the short numbers that help find the fault', () => {
    expect(redactText('Entry 7 is missing')).toBe('Entry 7 is missing');
    expect(redactText('Status 500 at line 42')).toBe('Status 500 at line 42');
  });
});

describe('scrubReport', () => {
  const report = {
    message: 'Failed for a@b.co',
    user: { id: 'u', email: 'a@b.co', ip_address: '1.2.3.4' },
    request: { url: 'https://x/v1/me?email=a@b.co', headers: { authorization: 'Bearer x' } },
    extra: { entry: 'Salary 90000' },
    breadcrumbs: [{ message: 'tapped Save 450' }],
    server_name: 'my-laptop',
    tags: { handled: 'yes' },
    transaction: 'GET /v1/entries/abc',
    modules: { react: '19' },
    logentry: { message: 'saved for a@b.co', formatted: 'saved for a@b.co' },
    exception: {
      values: [
        {
          type: 'TypeError',
          value: 'bad value 99999 for b@c.de',
          stacktrace: {
            frames: [
              {
                filename: 'app.js',
                lineno: 4,
                abs_path: 'C:/Users/me/app.js',
                vars: { a: 'Rent' },
              },
            ],
          },
        },
      ],
    },
    threads: { values: [{ stacktrace: { frames: [{ filename: 'x.js', vars: { b: 1 } }] } }] },
    contexts: { device: { model: 'Pixel' }, os: { name: 'Android' }, culture: { locale: 'en-IN' } },
    level: 'error',
  };

  it('drops who and what, keeps what went wrong and where', () => {
    const out = scrubReport(report) as typeof report & Record<string, unknown>;
    for (const gone of [
      'user',
      'request',
      'extra',
      'breadcrumbs',
      'server_name',
      'tags',
      'transaction',
      'modules',
    ]) {
      expect(out[gone]).toBeUndefined();
    }
    expect(out.message).toBe('Failed for [email]');
    expect(out.logentry).toEqual({ message: 'saved for [email]', formatted: 'saved for [email]' });
    expect(out.exception.values[0]).toMatchObject({
      type: 'TypeError',
      value: 'bad value [number] for [email]',
    });
    expect(out.level).toBe('error');
  });

  it('keeps each frame\u2019s file and line, but not its values or its place on disk', () => {
    const out = scrubReport(report);
    expect(out.exception.values[0]?.stacktrace?.frames).toEqual([
      { filename: 'app.js', lineno: 4 },
    ]);
    expect(out.threads.values[0]?.stacktrace?.frames).toEqual([{ filename: 'x.js' }]);
  });

  it('keeps only the phone\u2019s model and system version, with no empty entries', () => {
    expect(scrubReport(report).contexts).toEqual({
      device: { model: 'Pixel' },
      os: { name: 'Android' },
    });
  });

  it('does not change the report it was given', () => {
    scrubReport(report);
    expect(report.user.email).toBe('a@b.co');
    expect(report.exception.values[0]?.value).toContain('99999');
    expect(report.exception.values[0]?.stacktrace.frames[0]?.vars).toEqual({ a: 'Rent' });
  });
});
