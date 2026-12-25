import { createClient, type PostgrestError, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

const globalForDb = globalThis as { __supabase?: SupabaseClient };

/**
 * Service-role Supabase client. Bypasses RLS, so it must only be used on the server.
 * Cached on globalThis so the custom server and the Next.js route handlers share one client.
 */
export function db(): SupabaseClient {
  globalForDb.__supabase ??= createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return globalForDb.__supabase;
}

export class DbError extends Error {
  constructor(public readonly cause: PostgrestError) {
    super(cause.message);
  }
  get code() {
    return this.cause.code;
  }
}

/** Returns `data` from a Supabase response, throwing on error. */
export function unwrap<T>(result: { data: T; error: PostgrestError | null }): T {
  if (result.error) throw new DbError(result.error);
  return result.data;
}

/** Like unwrap, for `.single()` queries that always return a row when they succeed. */
export function unwrapRow(result: { data: Record<string, unknown> | null; error: PostgrestError | null }) {
  const row = unwrap(result);
  if (!row) throw new Error("Expected a row but the query returned none");
  return row;
}

/** Returns the exact count from a `{ count: "exact", head: true }` query, throwing on error. */
export function unwrapCount(result: { count: number | null; error: PostgrestError | null }): number {
  if (result.error) throw new DbError(result.error);
  return result.count ?? 0;
}

export function isUniqueViolation(error: unknown): boolean {
  return error instanceof DbError && error.code === "23505";
}

/** Builds a PostgREST `or` filter that matches `q` case-insensitively against any of `columns`. */
export function orIlike(columns: string[], q: string): string {
  const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const quoted = `"${pattern.replace(/["\\]/g, "\\$&")}"`;
  return columns.map((column) => `${column}.ilike.${quoted}`).join(",");
}

/** Escapes LIKE wildcards so `q` matches literally inside an `ilike` filter. */
export function ilikePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, "\\$&")}%`;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export async function pingDB(): Promise<boolean> {
  const { error } = await db().from("wa_settings").select("key", { count: "exact", head: true });
  return !error;
}
