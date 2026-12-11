import { freeBytes } from './db.ts';
import { buildRoutes, createApp, loadConfig } from './create.ts';
import { makeServer } from './server.ts';
import { startWorker } from './pipeline.ts';
import { startAudioWorker } from './audio.ts';
import { startRunWorker } from './runner.ts';
import { purgeAccounts } from './routes/account.ts';

const cfg = loadConfig(process.env);
const app = createApp(cfg);
const server = makeServer(app, buildRoutes());
const stopWorker = startWorker(app);
const stopAudio = startAudioWorker(app);
const stopRuns = startRunWorker(app);
// Accounts past their 7 days, sign-ups never confirmed, and old one-use links: cleared at start and every hour.
purgeAccounts(app);
setInterval(() => purgeAccounts(app), 3600_000).unref();
server.listen(cfg.port, cfg.host, () => {
  const free = freeBytes(cfg.dataDir);
  console.log(
    JSON.stringify({
      msg: 'ACTIGEN is running',
      address: `http://${cfg.host}:${cfg.port}`,
      env: cfg.env,
      engine: app.engine.name,
      scanner: app.scanner.name,
      disk_low: free < cfg.diskAlertBytes,
    }),
  );
});
const stop = (): void => {
  stopWorker();
  stopAudio();
  stopRuns();
  server.close(() => {
    app.db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
