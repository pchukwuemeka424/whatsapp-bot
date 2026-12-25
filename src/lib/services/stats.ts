import { db, unwrap, unwrapCount } from "@/lib/db";
import { tryGetEngine } from "@/lib/whatsapp/runtime";
import { TABLES } from "@/models";

function count(table: string, apply?: (query: ReturnType<typeof countQuery>) => ReturnType<typeof countQuery>) {
  const query = countQuery(table);
  return (apply ? apply(query) : query).then(unwrapCount);
}

function countQuery(table: string) {
  return db().from(table).select("*", { count: "exact", head: true });
}

export async function getSystemStats() {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [users, activeUsers, devicesByStatus, messages24h, warnings24h, blockedWords, globalWords] = await Promise.all([
    count(TABLES.users),
    count(TABLES.users, (q) => q.eq("is_active", true)),
    db().rpc("wa_device_status_counts").then((result) => unwrap(result) as { status: string; count: number }[]),
    count(TABLES.messageLogs, (q) => q.gte("created_at", dayAgo)),
    count(TABLES.warnings, (q) => q.gte("created_at", dayAgo)),
    count(TABLES.blockedWords),
    count(TABLES.blockedWords, (q) => q.is("device_id", null)),
  ]);
  const byStatus = Object.fromEntries(devicesByStatus.map((row) => [row.status, row.count])) as Record<string, number>;
  return {
    users,
    activeUsers,
    devices: Object.values(byStatus).reduce((sum, n) => sum + n, 0),
    devicesByStatus: byStatus,
    messages24h,
    warnings24h,
    blockedWords,
    globalWords,
  };
}

export function getRuntimeStats() {
  const memory = process.memoryUsage();
  return {
    uptime: Math.round(process.uptime()),
    memory: { rss: memory.rss, heapUsed: memory.heapUsed, heapTotal: memory.heapTotal },
    nodeVersion: process.version,
    activeClients: tryGetEngine()?.listActive() ?? [],
    engineRunning: tryGetEngine() !== null,
  };
}

export async function getBlockedWordStats() {
  return unwrap(await db().rpc("wa_blocked_word_stats")) as {
    byAction: Record<string, number>;
    topDevices: { deviceId: string; name: string; username: string; count: number }[];
  };
}
