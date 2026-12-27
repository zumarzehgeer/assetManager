/**
 * The page for deleting an account from a browser (a Google Play requirement, plan section 8).
 * It signs in with the same endpoints as the app, then deletes. The server sends it itself, so
 * it talks to the same address and needs no cross-site permission.
 */
import {
  BACKUP_RETENTION_DAYS,
  PLAY_SUBSCRIPTIONS_URL,
  SUBSCRIPTION_NOT_CANCELLED,
} from '@asset-manager/contracts';

/** Just the style, a file of its own so the page needs no inline style either. */
export const DELETE_PAGE_STYLE = `  body { font: 16px/1.5 system-ui, sans-serif; max-width: 34rem; margin: 2rem auto; padding: 0 1rem; color: #1b1b1b; }
  label { display: block; margin-top: 1rem; font-weight: 600; }
  input[type=email], input[type=password] { width: 100%; box-sizing: border-box; padding: .6rem; font: inherit; }
  button { margin-top: 1.5rem; padding: .7rem 1.2rem; font: inherit; background: #b3261e; color: #fff; border: 0; border-radius: .4rem; }
  button:disabled { opacity: .6; }
  #message { margin-top: 1rem; font-weight: 600; }
  .error { color: #b3261e; }
`;

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const deletePageHtml = ({
  supportEmail,
  developer,
}: {
  supportEmail?: string;
  developer?: string;
}) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Delete your Asset Manager account</title>
<link rel="stylesheet" href="/delete-account.css">
</head>
<body>
<h1>Delete your Asset Manager account</h1>
${developer ? `<p>Asset Manager, from ${escape(developer)}.</p>` : ''}
<p>This permanently deletes your account and everything stored for it on our server: your name and email, your password, your entries, assets, loans, categories, repeating entries and cash balances, and the list of phones signed in. It cannot be undone. Backups kept by our hosting provider are removed within ${BACKUP_RETENTION_DAYS} days.</p>
<p>The data stored on your phone is not touched by this page. Delete your account in the app to remove it too, or uninstall the app. If your phone backs up to your Google account, that backup is yours to remove there.</p>
<p><strong>${SUBSCRIPTION_NOT_CANCELLED}</strong> Cancel it first in <a href="${PLAY_SUBSCRIPTIONS_URL}">Google Play</a> if you have one.</p>
<form id="form">
  <label for="email">Email</label>
  <input id="email" type="email" autocomplete="email" required>
  <label for="password">Password</label>
  <input id="password" type="password" autocomplete="current-password" required>
  <label><input id="sure" type="checkbox" required> I understand this deletes my account for good.</label>
  <button id="go" type="submit">Delete my account</button>
</form>
<p id="message" role="status"></p>
${supportEmail ? `<p>Forgot your password, or lost the app? Write to <a href="mailto:${escape(supportEmail)}">${escape(supportEmail)}</a> from the email address on your account and we will delete it for you.</p>` : ''}
<script src="/delete-account.js"></script>
</body>
</html>
`;

/** A separate file, so the page can forbid inline scripts altogether. */
export const DELETE_PAGE_SCRIPT = `(function () {
  var form = document.getElementById('form');
  var message = document.getElementById('message');
  var go = document.getElementById('go');

  function say(text, isError) {
    message.textContent = text;
    message.className = isError ? 'error' : '';
  }

  function send(method, path, body, token) {
    var headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = 'Bearer ' + token;
    return fetch('/v1' + path, { method: method, headers: headers, body: JSON.stringify(body) })
      // The browser's own words for this, such as "Failed to fetch", help nobody.
      .catch(function () { throw new Error('Check your connection and try again.'); });
  }

  function whyNot(response, signingIn) {
    if (response.status === 401 && signingIn) {
      return 'That email and password do not match. If you already deleted this account, there is nothing more to do.';
    }
    if (response.status === 429) return 'Too many tries. Wait a few minutes and try again.';
    return 'Something went wrong. Try again in a little while.';
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var email = document.getElementById('email').value;
    var password = document.getElementById('password').value;
    go.disabled = true;
    say('Deleting…', false);
    send('POST', '/auth/login', { email: email, password: password, deviceName: 'Web page' })
      .then(function (login) {
        if (!login.ok) throw new Error(whyNot(login, true));
        return login.json();
      })
      .then(function (session) {
        return send('DELETE', '/me', { password: password }, session.accessToken);
      })
      .then(function (removed) {
        if (!removed.ok) throw new Error(whyNot(removed, false));
        form.hidden = true;
        say('Your account has been deleted.', false);
      })
      .catch(function (failure) {
        go.disabled = false;
        say(failure.message, true);
      });
  });
})();
`;
