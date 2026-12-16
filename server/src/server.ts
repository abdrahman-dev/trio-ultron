import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { startSyncWorker, stopSyncWorker } from "./modules/users/service.js";

const app = createApp();

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(`Trio API listening on http://${env.HOST}:${env.PORT}`);
  void startSyncWorker().catch((error: unknown) => {
    console.error("Failed to start the sync worker", error);
  });
});

let shuttingDown = false;

function shutdown(signal: NodeJS.Signals) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log(`Received ${signal}, shutting down`);
  stopSyncWorker();

  server.close((error) => {
    if (error) {
      console.error("Failed to close the HTTP server cleanly:", error.message);
      process.exitCode = 1;
    }
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
