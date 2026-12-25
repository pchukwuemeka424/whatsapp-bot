import path from "node:path";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable ${name}. Copy .env.example to .env and fill it in.`);
  }
  return value;
}

function int(name: string, fallback: number): number {
  const raw = process.env[name];
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const env = {
  get SUPABASE_URL() {
    return required("SUPABASE_URL");
  },
  get SUPABASE_ANON_KEY() {
    return required("SUPABASE_ANON_KEY");
  },
  get SUPABASE_SERVICE_ROLE_KEY() {
    return required("SUPABASE_SERVICE_ROLE_KEY");
  },
  get SUPABASE_JWT_SECRET() {
    return required("SUPABASE_JWT_SECRET");
  },
  get AUTH_SECRET() {
    return required("AUTH_SECRET");
  },
  get NODE_ENV() {
    return process.env.NODE_ENV ?? "development";
  },
  get PORT() {
    return int("PORT", 3000);
  },
  get WHATSAPP_SESSION_PATH() {
    return path.resolve(/*turbopackIgnore: true*/ process.env.WHATSAPP_SESSION_PATH ?? "./sessions");
  },
  get PUPPETEER_EXECUTABLE_PATH() {
    return process.env.PUPPETEER_EXECUTABLE_PATH || undefined;
  },
  get MAX_DEVICES_PER_USER() {
    return int("MAX_DEVICES_PER_USER", 3);
  },
  get SESSION_MAX_AGE() {
    return int("SESSION_MAX_AGE", 7 * 24 * 60 * 60);
  },
  get LOG_LEVEL() {
    return process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "info" : "debug");
  },
};
