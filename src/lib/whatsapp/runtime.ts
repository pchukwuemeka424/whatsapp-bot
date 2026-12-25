import type { WhatsAppEngine } from "./engine";

// The engine lives in the custom server process (server.ts). Next.js route handlers
// are bundled separately, so they reach the same instance through globalThis
// instead of importing (and duplicating) the engine module.
const globalForEngine = globalThis as { __waEngine?: WhatsAppEngine };

export function setEngine(engine: WhatsAppEngine) {
  globalForEngine.__waEngine = engine;
}

export function getEngine(): WhatsAppEngine {
  const engine = globalForEngine.__waEngine;
  if (!engine) {
    throw new Error("WhatsApp engine is not running. Start the app with `npm run dev` or `npm start` (not `next dev`).");
  }
  return engine;
}

export function tryGetEngine(): WhatsAppEngine | null {
  return globalForEngine.__waEngine ?? null;
}
