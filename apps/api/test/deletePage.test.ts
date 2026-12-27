import { runInNewContext } from 'node:vm';

import { expect, it } from 'vitest';

import { DELETE_PAGE_SCRIPT } from '../src/web/deleteAccountPage';

/** Runs the page's own script over the few parts of a browser it uses, and submits the form. */
async function submitWith(fetch: () => Promise<unknown>) {
  let submit: (event: object) => void = () => {};
  const elements = {
    form: {
      addEventListener: (_name: string, listener: typeof submit) => {
        submit = listener;
      },
    },
    message: { textContent: '' },
    go: { disabled: false },
    email: { value: 'me@example.com' },
    password: { value: 'secret' },
  };
  runInNewContext(DELETE_PAGE_SCRIPT, {
    document: { getElementById: (id: keyof typeof elements) => elements[id] },
    fetch,
  });
  submit({ preventDefault: () => {} });
  await new Promise((resolve) => setTimeout(resolve, 10));
  return elements;
}

it('says to check the connection when the server cannot be reached', async () => {
  const { message, go } = await submitWith(() => Promise.reject(new TypeError('Failed to fetch')));
  expect(message.textContent).toBe('Check your connection and try again.');
  expect(go.disabled).toBe(false);
});

it('still says when the password is wrong', async () => {
  const { message } = await submitWith(async () => ({ ok: false, status: 401 }));
  expect(message.textContent).toMatch(/do not match/);
});
