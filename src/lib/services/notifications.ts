import { camelizeAll } from "@/lib/case";
import { db, unwrap } from "@/lib/db";
import { logger } from "@/lib/logger";
import type { NotificationDTO } from "@/lib/types";
import { TABLES } from "@/models";

export async function createNotification(input: {
  userId: string;
  type: string;
  title: string;
  body: string;
  href?: string | null;
  deviceId?: string | null;
}) {
  const { error } = await db().from(TABLES.notifications).insert({
    user_id: input.userId,
    type: input.type,
    title: input.title,
    body: input.body,
    href: input.href ?? null,
    device_id: input.deviceId ?? null,
  });
  if (error) logger.error({ err: error }, "Failed to write notification");
}

export async function notifyDeviceStatus(deviceId: string, status: "disconnected" | "error", previous: string | null) {
  if (previous !== "connected") return;
  const device = unwrap(
    await db().from(TABLES.devices).select("id, user_id, name").eq("id", deviceId).maybeSingle(),
  ) as { id: string; user_id: string; name: string } | null;
  if (!device) return;
  await createNotification({
    userId: device.user_id,
    type: status === "error" ? "device_error" : "device_disconnected",
    title: status === "error" ? `${device.name} hit an error` : `${device.name} disconnected`,
    body: status === "error" ? "The WhatsApp session stopped unexpectedly." : "The device is no longer connected.",
    href: `/devices/${device.id}`,
    deviceId: device.id,
  });
}

export async function notifyFilterDigest(deviceId: string, word: string) {
  const device = unwrap(
    await db().from(TABLES.devices).select("id, user_id, name").eq("id", deviceId).maybeSingle(),
  ) as { id: string; user_id: string; name: string } | null;
  if (!device) return;
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const existing = unwrap(
    await db()
      .from(TABLES.notifications)
      .select("id")
      .eq("user_id", device.user_id)
      .eq("device_id", device.id)
      .eq("type", "filter_digest")
      .is("read_at", null)
      .gte("created_at", since)
      .maybeSingle(),
  );
  if (existing) return;
  await createNotification({
    userId: device.user_id,
    type: "filter_digest",
    title: `Filter activity on ${device.name}`,
    body: `A message matched "${word}". Open the device to review recent filter events.`,
    href: `/devices/${device.id}?tab=warnings`,
    deviceId: device.id,
  });
}

export async function listNotifications(userId: string, limit = 30): Promise<NotificationDTO[]> {
  const rows = unwrap(
    await db()
      .from(TABLES.notifications)
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
  );
  return camelizeAll<NotificationDTO>(rows);
}

export async function markNotificationsRead(userId: string, ids?: string[], all?: boolean) {
  let query = db().from(TABLES.notifications).update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  if (!all) {
    if (!ids?.length) return;
    query = query.in("id", ids);
  }
  unwrap(await query);
}
