import type { WhatsAppEngine } from "./engine";

// The engine lives in the custom server process (server.ts). Next.js route handlers
// are bundled separately, so they reach the same instance through globalThis
// instead of importing (and duplicating) the engine module.
const globalForEngine = globalThis as { __waEngine?: WhatsAppEngine };

export const ENGINE_UNAVAILABLE =
  "WhatsApp linking is unavailable on this host. Start the app with the Node server (`npm run dev` or `npm start`) so the WhatsApp engine can run.";

export class EngineUnavailableError extends Error {
  readonly status = 503;

  constructor() {
    super(ENGINE_UNAVAILABLE);
    this.name = "EngineUnavailableError";
  }
}

export function setEngine(engine: WhatsAppEngine) {
  globalForEngine.__waEngine = engine;
}

export function getEngine(): WhatsAppEngine {
  const engine = globalForEngine.__waEngine;
  if (!engine) throw new EngineUnavailableError();
  return engine;
}

export function tryGetEngine(): WhatsAppEngine | null {
  return globalForEngine.__waEngine ?? null;
}
