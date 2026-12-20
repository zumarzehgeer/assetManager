/** Starts the server, and shuts it down cleanly when the host asks. */
import { buildApp } from './app';
import { loadConfig } from './config';
import { openDb } from './db/client';
import { forLog } from './log';
import { purgeTombstones } from './sync/purge';

const config = loadConfig(process.env);
const database = openDb(config.DATABASE_URL, (error) => console.error(error));
const app = await buildApp({ config, db: database.db });

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    void app
      .close()
      .then(database.close)
      .then(() => process.exit(0));
  });
}

// Old deletes are cleared out at startup and daily after.
const report = (error: unknown) => app.log.error(forLog(error), 'purge failed');
const purge = () => void purgeTombstones(database.db, report).catch(report);
purge();
setInterval(purge, 24 * 60 * 60 * 1000).unref();

await app.listen({ port: config.PORT, host: '0.0.0.0' });
