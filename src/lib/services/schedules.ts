import { camelize, camelizeAll } from "@/lib/case";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { logger } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";
import type { ScheduledMessageDTO } from "@/lib/types";
import { tryGetEngine } from "@/lib/whatsapp/runtime";
import { getDeviceById, TABLES } from "@/models";
import { createNotification } from "./notifications";

export async function listSchedules(userId: string, isAdmin: boolean): Promise<ScheduledMessageDTO[]> {
  let query = db().from(TABLES.schedules).select("*, wa_devices(name)").order("scheduled_at", { ascending: true });
  if (!isAdmin) query = query.eq("user_id", userId);
  const rows = unwrap(await query) as (Record<string, unknown> & { wa_devices?: { name: string } | null })[];
  return rows.map((row) => {
    const item = camelize<ScheduledMessageDTO>(row);
    item.deviceName = row.wa_devices?.name ?? null;
    return item;
  });
}

export async function processDueSchedules() {
  const engine = tryGetEngine();
  if (!engine) return 0;
  const due = unwrap(
    await db()
      .from(TABLES.schedules)
      .select("*")
      .eq("status", "pending")
      .lte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true })
      .limit(20),
  );
  const items = camelizeAll<ScheduledMessageDTO>(due);
  let processed = 0;
  for (const item of items) {
    const claimed = unwrap(
      await db()
        .from(TABLES.schedules)
        .update({ status: "sending" })
        .eq("id", item.id)
        .eq("status", "pending")
        .select("id"),
    );
    if (!claimed?.length) continue;
    processed++;
    const device = await getDeviceById(item.deviceId);
    const limit = checkRateLimit(`send:${item.deviceId}`, 20, 60_000);
    try {
      if (!device) throw new Error("Device no longer exists");
      if (!limit.ok) throw new Error("Send rate limit reached; will retry");
      await engine.sendMessage(device.sessionId, item.phoneNumber, item.body);
      unwrap(
        await db()
          .from(TABLES.schedules)
          .update({ status: "sent", sent_at: new Date().toISOString(), error: null })
          .eq("id", item.id),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to send";
      const retry = message.includes("rate limit") || message.includes("not connected");
      unwrap(
        await db()
          .from(TABLES.schedules)
          .update({
            status: retry ? "pending" : "failed",
            error: message,
            scheduled_at: retry ? new Date(Date.now() + 60_000).toISOString() : item.scheduledAt,
          })
          .eq("id", item.id),
      );
      if (!retry) {
        await createNotification({
          userId: item.userId,
          type: "schedule_failed",
          title: "Scheduled message failed",
          body: message,
          href: "/schedules",
          deviceId: item.deviceId,
        });
      }
      logger.warn({ err: error, scheduleId: item.id }, "Scheduled send failed");
    }
  }
  return processed;
}

export { unwrapRow };
