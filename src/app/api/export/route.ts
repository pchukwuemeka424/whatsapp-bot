import { HttpError, requireUser, route } from "@/lib/api";
import { csvResponse, toCsv } from "@/lib/csv";
import { db, isUuid, unwrap } from "@/lib/db";
import { isAdminRole, listUserDevices, TABLES } from "@/models";

export const GET = route(async (request) => {
  const user = await requireUser();
  const type = request.nextUrl.searchParams.get("type");
  const deviceId = request.nextUrl.searchParams.get("deviceId");
  if (deviceId && !isUuid(deviceId)) throw new HttpError(400, "Invalid device");
  const admin = isAdminRole(user.role);
  const ownDevices = await listUserDevices(user.id);
  const ownIds = ownDevices.map((device) => device.id);

  if (type === "messages" || type === "warnings") {
    const table = type === "messages" ? TABLES.messageLogs : TABLES.warnings;
    let query = db().from(table).select("*").order("created_at", { ascending: false }).limit(5000);
    if (deviceId) {
      if (!admin && !ownIds.includes(deviceId)) throw new HttpError(404, "Device not found");
      query = query.eq("device_id", deviceId);
    } else if (!admin) {
      if (ownIds.length === 0) return csvResponse(`${type}.csv`, toCsv(["id"], []));
      query = query.in("device_id", ownIds);
    }
    const rows = unwrap(await query) as Record<string, unknown>[];
    const columns =
      type === "messages"
        ? ["created_at", "device_id", "direction", "from", "to", "type", "flag", "content"]
        : ["created_at", "device_id", "phone_number", "word", "action", "original_message", "notified"];
    return csvResponse(`${type}.csv`, toCsv(columns, rows));
  }

  if (type === "blocklist") {
    if (!deviceId) throw new HttpError(400, "deviceId is required");
    if (!admin && !ownIds.includes(deviceId)) throw new HttpError(404, "Device not found");
    const rows = unwrap(
      await db().from(TABLES.blocklist).select("*").eq("device_id", deviceId).order("created_at", { ascending: false }),
    ) as Record<string, unknown>[];
    return csvResponse("blocklist.csv", toCsv(["phone_number", "contact_name", "reason", "is_excluded", "created_at"], rows));
  }

  if (!admin) throw new HttpError(403, "Admin access required");

  if (type === "users") {
    const rows = unwrap(await db().from(TABLES.users).select("username, email, full_name, role, is_active, last_login, created_at")) as Record<
      string,
      unknown
    >[];
    return csvResponse("users.csv", toCsv(["username", "email", "full_name", "role", "is_active", "last_login", "created_at"], rows));
  }
  if (type === "devices") {
    const rows = unwrap(
      await db().from("wa_devices_with_owner").select("name, status, phone_number, owner_username, last_seen, created_at"),
    ) as Record<string, unknown>[];
    return csvResponse(
      "devices.csv",
      toCsv(["name", "status", "phone_number", "owner_username", "last_seen", "created_at"], rows),
    );
  }
  if (type === "audit") {
    const rows = unwrap(
      await db().from(TABLES.auditLogs).select("*").order("created_at", { ascending: false }).limit(5000),
    ) as Record<string, unknown>[];
    return csvResponse("audit.csv", toCsv(["created_at", "actor_name", "action", "target_type", "target_id"], rows));
  }

  throw new HttpError(400, "Unknown export type");
});
