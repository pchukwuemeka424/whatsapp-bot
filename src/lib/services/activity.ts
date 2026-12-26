import { db, orIlike, searchQuery, unwrap } from "@/lib/db";
import type { ActivityItemDTO, ActivityPageDTO } from "@/lib/types";
import { TABLES } from "@/models";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_FETCH = 1000;
const ACTIVITY_KINDS = ["message", "warning", "device"] as const;

type ActivityKind = (typeof ACTIVITY_KINDS)[number];

function compareActivity(a: ActivityItemDTO, b: ActivityItemDTO) {
  const delta = +new Date(b.createdAt) - +new Date(a.createdAt);
  if (delta !== 0) return delta;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

function matchesQuery(item: ActivityItemDTO, q: string) {
  const haystack = [item.title, item.detail, item.userName, item.deviceName].filter(Boolean).join(" ").toLowerCase();
  return haystack.includes(q.toLowerCase());
}

export async function listActivity(options: {
  userId: string;
  isAdmin: boolean;
  ownerId?: string | null;
  deviceIds?: string[];
  kind?: string | null;
  q?: string | null;
  limit?: number;
  offset?: number;
  deviceBase?: string;
}): Promise<ActivityPageDTO> {
  const limit = Math.min(MAX_LIMIT, Math.max(1, options.limit ?? DEFAULT_LIMIT));
  const offset = Math.max(0, options.offset ?? 0);
  const fetchLimit = Math.min(MAX_FETCH, offset + limit);
  const kind = ACTIVITY_KINDS.includes(options.kind as ActivityKind) ? (options.kind as ActivityKind) : null;
  const q = searchQuery(options.q);
  const deviceBase = options.deviceBase ?? (options.isAdmin ? "/admin/devices" : "/devices");

  let devicesQuery = db().from(TABLES.devices).select("id, name, status, last_seen, updated_at, user_id");
  if (!options.isAdmin) devicesQuery = devicesQuery.eq("user_id", options.userId);
  else if (options.ownerId) devicesQuery = devicesQuery.eq("user_id", options.ownerId);
  if (options.deviceIds) devicesQuery = devicesQuery.in("id", options.deviceIds);
  const devices = unwrap(await devicesQuery) as {
    id: string;
    name: string;
    status: string;
    last_seen: string | null;
    updated_at: string;
    user_id: string;
  }[];
  const ids = devices.map((device) => device.id);
  if (ids.length === 0) return { items: [], hasMore: false, nextOffset: offset };

  const ownerIds = [...new Set(devices.map((device) => device.user_id))];
  const owners = unwrap(
    await db().from(TABLES.users).select("id, username, full_name").in("id", ownerIds),
  ) as { id: string; username: string; full_name: string }[];
  const ownerNames = new Map(owners.map((owner) => [owner.id, owner.full_name || owner.username]));
  const devicesById = new Map(devices.map((device) => [device.id, device]));

  const includeMessages = kind === null || kind === "message";
  const includeWarnings = kind === null || kind === "warning";
  const includeDevices = kind === null || kind === "device";

  const [messages, warnings] = await Promise.all([
    includeMessages
      ? (() => {
          let query = db()
            .from(TABLES.messageLogs)
            .select("id, device_id, direction, from, to, content, created_at")
            .in("device_id", ids)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(fetchLimit);
          if (q) query = query.or(orIlike(["content", "from", "to"], q));
          return query;
        })()
      : Promise.resolve({ data: [], error: null }),
    includeWarnings
      ? (() => {
          let query = db()
            .from(TABLES.warnings)
            .select("id, device_id, phone_number, word, action, created_at")
            .in("device_id", ids)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .limit(fetchLimit);
          if (q) query = query.or(orIlike(["word", "phone_number", "original_message"], q));
          return query;
        })()
      : Promise.resolve({ data: [], error: null }),
  ]);

  const messageRows = unwrap(messages) as {
    id: string;
    device_id: string;
    direction: string;
    from: string;
    to: string;
    content: string;
    created_at: string;
  }[];
  const warningRows = unwrap(warnings) as {
    id: string;
    device_id: string;
    phone_number: string;
    word: string;
    action: string;
    created_at: string;
  }[];

  const itemFor = (
    deviceId: string,
    partial: Pick<ActivityItemDTO, "id" | "kind" | "title" | "detail" | "href" | "createdAt">,
  ): ActivityItemDTO => {
    const device = devicesById.get(deviceId);
    return {
      ...partial,
      userId: device?.user_id ?? null,
      userName: device ? (ownerNames.get(device.user_id) ?? null) : null,
      deviceId,
      deviceName: device?.name ?? null,
    };
  };

  const items: ActivityItemDTO[] = [];
  if (includeDevices) {
    for (const device of devices) {
      const item = itemFor(device.id, {
        id: `device-${device.id}`,
        kind: "device",
        title: `${device.name} is ${device.status}`,
        detail: device.last_seen ? "Last seen updated" : "No session yet",
        href: `${deviceBase}/${device.id}`,
        createdAt: device.last_seen ?? device.updated_at,
      });
      if (!q || matchesQuery(item, q)) items.push(item);
    }
  }
  for (const row of messageRows) {
    items.push(
      itemFor(row.device_id, {
        id: `message-${row.id}`,
        kind: "message",
        title: `${row.direction === "in" ? "Incoming" : "Outgoing"} on ${devicesById.get(row.device_id)?.name ?? "device"}`,
        detail: row.content,
        href: `${deviceBase}/${row.device_id}?tab=messages`,
        createdAt: row.created_at,
      }),
    );
  }
  for (const row of warningRows) {
    items.push(
      itemFor(row.device_id, {
        id: `warning-${row.id}`,
        kind: "warning",
        title: `${row.action} on ${devicesById.get(row.device_id)?.name ?? "device"}`,
        detail: `+${row.phone_number} matched "${row.word}"`,
        href: `${deviceBase}/${row.device_id}?tab=warnings`,
        createdAt: row.created_at,
      }),
    );
  }

  const merged = items.sort(compareActivity);
  const page = merged.slice(offset, offset + limit);
  const sourcesMayHaveMore = messageRows.length === fetchLimit || warningRows.length === fetchLimit;
  const hitFetchCap = fetchLimit === MAX_FETCH && sourcesMayHaveMore;
  const hasMore = page.length === limit && (merged.length > offset + page.length || sourcesMayHaveMore) && !hitFetchCap;

  return { items: page, hasMore, nextOffset: offset + page.length };
}
