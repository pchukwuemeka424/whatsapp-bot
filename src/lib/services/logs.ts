import type { PostgrestError } from "@supabase/supabase-js";
import { camelizeAll } from "@/lib/case";
import { db, isUuid, orIlike, searchQuery, unwrap } from "@/lib/db";
import type { Paginated } from "@/lib/types";
import { FILTER_ACTIONS, MESSAGE_FLAGS, type MessageLog, type Warning } from "@/models";

export type { Paginated };

interface Page {
  page: number;
  limit: number;
  skip: number;
}

export async function listMessages(
  options: Page & { device?: string; q?: string | null; direction?: string | null; flag?: string | null },
): Promise<Paginated<MessageLog>> {
  let query = db().from("wa_message_logs_with_device").select("*", { count: "exact" });
  if (options.device) {
    if (!isUuid(options.device)) return { items: [], total: 0, page: options.page, pages: 1 };
    query = query.eq("device_id", options.device);
  }
  if (options.direction === "in" || options.direction === "out") query = query.eq("direction", options.direction);
  if (options.flag === "flagged") query = query.not("flag", "is", null);
  else if (MESSAGE_FLAGS.includes(options.flag as never)) query = query.eq("flag", options.flag as string);
  const messageQuery = searchQuery(options.q);
  if (messageQuery) query = query.or(orIlike(["content", "from", "to"], messageQuery));
  return toPage<MessageLog>(await query.order("created_at", { ascending: false }).range(...pageRange(options)), options);
}

export async function listWarnings(
  options: Page & { device?: string; q?: string | null; action?: string | null; phone?: string | null },
): Promise<Paginated<Warning>> {
  let query = db().from("wa_warnings_with_device").select("*", { count: "exact" });
  if (options.device) {
    if (!isUuid(options.device)) return { items: [], total: 0, page: options.page, pages: 1 };
    query = query.eq("device_id", options.device);
  }
  if (FILTER_ACTIONS.includes(options.action as never)) query = query.eq("action", options.action as string);
  if (options.phone) query = query.eq("phone_number", options.phone);
  const warningQuery = searchQuery(options.q);
  if (warningQuery) query = query.or(orIlike(["word", "phone_number", "original_message"], warningQuery));
  return toPage<Warning>(await query.order("created_at", { ascending: false }).range(...pageRange(options)), options);
}

export function pageRange({ skip, limit }: Page): [number, number] {
  return [skip, skip + limit - 1];
}

/** Converts a `{ count: "exact" }` ranged query result into a page of camelCased items. */
export function toPage<T>(
  result: { data: Record<string, unknown>[] | null; count: number | null; error: PostgrestError | null },
  { page, limit }: Page,
): Paginated<T> {
  const rows = unwrap(result);
  const total = result.count ?? 0;
  return { items: camelizeAll<T>(rows), total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}

export async function warningStats(device: string, days = 30) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const stats = unwrap(
    await db().rpc("wa_warning_stats", { p_device: device, p_since: since.toISOString() }),
  ) as {
    byAction: Record<string, number>;
    daily: { date: string; count: number }[];
    frequentViolators: { phoneNumber: string; count: number; lastViolation: string; words: string[] }[];
  };
  return { days, ...stats };
}
