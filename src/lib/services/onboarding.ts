import { db, unwrapCount } from "@/lib/db";
import { listUserDevices, TABLES } from "@/models";

/** Where a signed-in user should go to link WhatsApp when nothing is connected yet. */
export async function connectPathForUser(userId: string): Promise<string> {
  const devices = await listUserDevices(userId);
  if (devices.some((device) => device.status === "connected")) return "/dashboard";
  if (devices[0]) return `/devices/${devices[0].id}`;
  return "/devices/new";
}

export async function getOnboarding(userId: string, dismissed: boolean) {
  const devices = await unwrapCount(
    await db().from(TABLES.devices).select("id", { count: "exact", head: true }).eq("user_id", userId),
  );
  const connected = await unwrapCount(
    await db()
      .from(TABLES.devices)
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "connected"),
  );
  const deviceRows = (await db().from(TABLES.devices).select("id").eq("user_id", userId)).data as { id: string }[] | null;
  const ids = (deviceRows ?? []).map((row) => row.id);
  let rules = 0;
  if (ids.length > 0) {
    const [blocked, words] = await Promise.all([
      unwrapCount(await db().from(TABLES.blocklist).select("id", { count: "exact", head: true }).in("device_id", ids)),
      unwrapCount(await db().from(TABLES.blockedWords).select("id", { count: "exact", head: true }).in("device_id", ids)),
    ]);
    rules = blocked + words;
  }
  const steps = [
    { id: "account", label: "Create your account", done: true, href: "/profile" },
    { id: "device", label: "Link your first WhatsApp device", done: devices > 0, href: "/devices/new" },
    {
      id: "connect",
      label: "Get a device online",
      done: connected > 0,
      href: ids[0] ? `/devices/${ids[0]}` : "/devices/new",
    },
    {
      id: "filter",
      label: "Add a blocklist contact or filter rule",
      done: rules > 0,
      href: ids[0] ? `/devices/${ids[0]}?tab=words` : "/devices/new",
    },
  ];
  return { dismissed, complete: steps.every((step) => step.done), steps };
}
