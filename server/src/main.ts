import { freeBytes } from './db.ts';
import { buildRoutes, createApp, loadConfig } from './create.ts';
import { makeServer } from './server.ts';
import { startWorker } from './pipeline.ts';

const cfg = loadConfig(process.env);
const app = createApp(cfg);
const server = makeServer(app, buildRoutes());
const stopWorker = startWorker(app);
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
  server.close(() => {
    app.db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
