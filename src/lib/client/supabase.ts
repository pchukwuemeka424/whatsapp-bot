"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

interface RealtimeToken {
  token: string;
  expiresAt: number;
  url: string;
  anonKey: string;
}

const REFRESH_MARGIN_SECONDS = 5 * 60;

let current: RealtimeToken | null = null;
let pending: Promise<RealtimeToken> | null = null;
let clientPromise: Promise<SupabaseClient> | null = null;

async function fetchToken(): Promise<RealtimeToken> {
  const response = await fetch("/api/realtime/token", { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error(`Realtime token request failed (${response.status})`);
  return (await response.json()) as RealtimeToken;
}

/** Returns a cached token, refreshing it shortly before it expires. */
async function getToken(): Promise<RealtimeToken> {
  const now = Date.now() / 1000;
  if (current && current.expiresAt - now > REFRESH_MARGIN_SECONDS) return current;
  pending ??= fetchToken()
    .then((token) => (current = token))
    .finally(() => {
      pending = null;
    });
  return pending;
}

/**
 * Browser Supabase client used only for Realtime subscriptions. The project URL and anon key
 * come from the server at runtime, and the access token is minted by /api/realtime/token.
 */
export function getSupabase(): Promise<SupabaseClient> {
  clientPromise ??= getToken()
    .then(({ url, anonKey }) =>
      createClient(url, anonKey, {
        accessToken: async () => (await getToken()).token,
      }),
    )
    .catch((error) => {
      clientPromise = null;
      throw error;
    });
  return clientPromise;
}
