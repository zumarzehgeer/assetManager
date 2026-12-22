/** The page a person opens in a browser to delete their account, with its script and style. */
import type { FastifyPluginAsync } from 'fastify';

import type { Config } from '../config';
import { DELETE_PAGE_SCRIPT, DELETE_PAGE_STYLE, deletePageHtml } from '../web/deleteAccountPage';

/** Nothing but this server's own page and script may run, and nothing may frame it. */
const SECURITY = {
  'content-security-policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; " +
    "form-action 'none'; frame-ancestors 'none'; base-uri 'none'",
  'x-content-type-options': 'nosniff',
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
};

export const webRoutes: FastifyPluginAsync<{ config: Config }> = async (app, { config }) => {
  const serve = (path: string, type: string, body: () => string) =>
    app.get(path, { schema: { hide: true } }, async (_request, reply) =>
      reply.headers(SECURITY).type(`${type}; charset=utf-8`).send(body()),
    );
  serve('/delete-account', 'text/html', () =>
    deletePageHtml({ supportEmail: config.SUPPORT_EMAIL, developer: config.DEVELOPER_NAME }),
  );
  serve('/delete-account.js', 'text/javascript', () => DELETE_PAGE_SCRIPT);
  serve('/delete-account.css', 'text/css', () => DELETE_PAGE_STYLE);
};
