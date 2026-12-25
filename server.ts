import { createServer } from "node:http";
import { loadEnvConfig } from "@next/env";
import next from "next";

const dev = process.env.NODE_ENV !== "production";
loadEnvConfig(process.cwd(), dev);

const RETENTION_INTERVAL_MS = 60 * 60 * 1000;

async function main() {
  // Imported after env is loaded so modules that read env at import time see it.
  const { env } = await import("./src/lib/env");
  const { logger } = await import("./src/lib/logger");
  const { pingDB } = await import("./src/lib/db");
  const { purgeExpiredMessageLogs } = await import("./src/lib/settings");
  const { WhatsAppEngine } = await import("./src/lib/whatsapp/engine");
  const { setEngine } = await import("./src/lib/whatsapp/runtime");

  const app = next({ dev, port: env.PORT });
  const handle = app.getRequestHandler();
  await app.prepare();
  if (!(await pingDB())) {
    throw new Error("Cannot reach Supabase. Check SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY and that migrations ran.");
  }
  logger.info("Connected to Supabase");

  const httpServer = createServer((req, res) => {
    handle(req, res);
  });

  const engine = new WhatsAppEngine();
  setEngine(engine);
  await engine.bootstrap();

  const { processDueSchedules } = await import("./src/lib/services/schedules");

  const purge = () =>
    purgeExpiredMessageLogs()
      .then((removed) => removed > 0 && logger.info({ removed }, "Expired message logs purged"))
      .catch((error) => logger.error({ err: error }, "Message log purge failed"));
  void purge();
  const retentionTimer = setInterval(purge, RETENTION_INTERVAL_MS);
  retentionTimer.unref();

  const runSchedules = () =>
    processDueSchedules()
      .then((processed) => processed > 0 && logger.info({ processed }, "Scheduled messages processed"))
      .catch((error) => logger.error({ err: error }, "Scheduled message worker failed"));
  void runSchedules();
  const scheduleTimer = setInterval(runSchedules, 15_000);
  scheduleTimer.unref();

  httpServer.listen(env.PORT, () => {
    logger.info(`WhatsApp Bot Manager ready on http://localhost:${env.PORT} (${dev ? "development" : "production"})`);
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Shutting down");
    const forceExit = setTimeout(() => process.exit(1), 15_000);
    forceExit.unref();
    clearInterval(retentionTimer);
    clearInterval(scheduleTimer);
    await engine.shutdown();
    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());
      httpServer.closeAllConnections();
    });
    await app.close?.();
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
