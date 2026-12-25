import pino from "pino";
import { env } from "./env";

const globalForLogger = globalThis as { __logger?: pino.Logger };

function createLogger() {
  const pretty = env.NODE_ENV !== "production";
  return pino({
    level: env.LOG_LEVEL,
    transport: pretty
      ? { target: "pino-pretty", options: { colorize: true, translateTime: "HH:MM:ss", ignore: "pid,hostname" } }
      : undefined,
  });
}

export const logger = (globalForLogger.__logger ??= createLogger());
