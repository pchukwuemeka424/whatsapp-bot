"use client";

import { useRouter } from "next/navigation";
import { useRealtimeRefresh, type RealtimeSubscription } from "@/hooks/use-realtime";

/** Re-renders the current server component page when any of the subscribed tables change. */
export function LiveRefresh({ subscriptions, delayMs = 2000 }: { subscriptions: RealtimeSubscription[]; delayMs?: number }) {
  const router = useRouter();
  useRealtimeRefresh(subscriptions, () => router.refresh(), { delayMs });
  return null;
}
