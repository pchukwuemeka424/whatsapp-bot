"use client";

import { useEffect, useRef } from "react";
import type { RealtimeChannel, RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/client/supabase";

export type RealtimeTable = "wa_devices" | "wa_warnings" | "wa_message_logs" | "wa_notifications";
export type RealtimeEvent = "INSERT" | "UPDATE" | "DELETE" | "*";

export interface RealtimeSubscription {
  table: RealtimeTable;
  event?: RealtimeEvent;
  /** PostgREST-style filter, e.g. `device_id=eq.<uuid>`. */
  filter?: string;
}

type Row = Record<string, unknown>;
export type RealtimeChange = RealtimePostgresChangesPayload<Row>;

let channelCounter = 0;

/**
 * Subscribes to Supabase Realtime `postgres_changes` for the given tables. RLS limits the
 * events to rows the signed-in user may read. Pass `enabled: false` to skip subscribing.
 */
export function useRealtime(
  subscriptions: RealtimeSubscription[],
  onChange: (change: RealtimeChange) => void,
  enabled = true,
) {
  const handler = useRef(onChange);
  useEffect(() => {
    handler.current = onChange;
  });

  const key = JSON.stringify(subscriptions);

  useEffect(() => {
    if (!enabled) return;
    const specs = JSON.parse(key) as RealtimeSubscription[];
    let channel: RealtimeChannel | null = null;
    let cancelled = false;

    getSupabase()
      .then((supabase) => {
        if (cancelled) return;
        channel = supabase.channel(`live-${++channelCounter}`);
        for (const spec of specs) {
          channel.on(
            "postgres_changes",
            { event: spec.event ?? "*", schema: "public", table: spec.table, filter: spec.filter },
            (payload: RealtimeChange) => handler.current(payload),
          );
        }
        channel.subscribe();
      })
      .catch((error) => console.warn("Realtime unavailable:", error));

    return () => {
      cancelled = true;
      if (channel) void channel.unsubscribe();
    };
  }, [key, enabled]);
}

/** Like useRealtime, but runs `refresh` at most once per `delayMs`, however many changes arrive. */
export function useRealtimeRefresh(
  subscriptions: RealtimeSubscription[],
  refresh: () => void,
  { enabled = true, delayMs = 750 }: { enabled?: boolean; delayMs?: number } = {},
) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useRealtime(
    subscriptions,
    () => {
      if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        latest.current();
      }, delayMs);
    },
    enabled,
  );
}
