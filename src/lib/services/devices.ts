import { db, unwrap } from "@/lib/db";
import { tryGetEngine } from "@/lib/whatsapp/runtime";
import { TABLES, type Device } from "@/models";

/** Stops the client and removes a device; blocklist, rules, warnings and logs cascade in the DB. */
export async function deleteDeviceCascade(device: Pick<Device, "id" | "sessionId">) {
  const engine = tryGetEngine();
  if (engine) {
    await engine.stop(device.sessionId, { logout: true }).catch(() => undefined);
    await engine.removeSessionData(device.sessionId);
  }
  unwrap(await db().from(TABLES.devices).delete().eq("id", device.id));
}

export async function deleteUserDevices(userId: string) {
  const devices = unwrap(await db().from(TABLES.devices).select("id, session_id").eq("user_id", userId)) as {
    id: string;
    session_id: string;
  }[];
  for (const device of devices) await deleteDeviceCascade({ id: device.id, sessionId: device.session_id });
}
