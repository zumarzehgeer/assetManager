/** Starts the server, and shuts it down cleanly when the host asks. */
import { buildApp } from './app';
import { removeOldCodes } from './auth/codes';
import { removeOldTokens } from './auth/sessions';
import { loadConfig } from './config';
import { openDb } from './db/client';
import { forLog } from './log';
import { startMonitoring } from './monitoring';
import { purgeTombstones } from './sync/purge';

const config = loadConfig(process.env);
const database = openDb(config.DATABASE_URL, (error) => console.error(error));
const monitoring = startMonitoring(config);
const app = await buildApp({ config, db: database.db, reportError: monitoring.report });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app
      .close()
      .then(database.close)
      .then(monitoring.flush)
      .then(() => process.exit(0));
  });
}

// What nothing else caught: log it, report it, and exit so the host restarts a clean process.
for (const event of ['uncaughtException', 'unhandledRejection'] as const) {
  process.once(event, (error) => {
    app.log.error(forLog(error), event);
    monitoring.report(error);
    void monitoring.flush().then(() => process.exit(1));
  });
}

// Old deletes, sign-in tokens and emailed codes are cleared out at startup and daily after.
const purgeFailed = (error: unknown) => {
  app.log.error(forLog(error), 'purge failed');
  monitoring.report(error);
};
const purge = () => {
  void purgeTombstones(database.db, purgeFailed).catch(purgeFailed);
  void removeOldTokens(database.db).catch(purgeFailed);
  void removeOldCodes(database.db).catch(purgeFailed);
};
purge();
setInterval(purge, 24 * 60 * 60 * 1000).unref();

await app.listen({ port: config.PORT, host: '0.0.0.0' });
