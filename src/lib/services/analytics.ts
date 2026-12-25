import { db, unwrap } from "@/lib/db";
import type { DailyCount } from "@/lib/types";

export function fillDailySeries(days: number, messages: DailyCount[], warnings: DailyCount[]) {
  const messageMap = new Map(messages.map((row) => [row.date, row.count]));
  const warningMap = new Map(warnings.map((row) => [row.date, row.count]));
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    series.push({
      date: date.slice(5),
      messages: messageMap.get(date) ?? 0,
      warnings: warningMap.get(date) ?? 0,
      count: messageMap.get(date) ?? 0,
    });
  }
  return series;
}

export async function dailyCounts(deviceIds: string[] | null, days = 14) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  if (deviceIds && deviceIds.length === 0) {
    return { days, series: fillDailySeries(days, [], []), messages: [], warnings: [] };
  }
  const stats = unwrap(
    await db().rpc("wa_daily_counts", {
      p_device_ids: deviceIds,
      p_since: since.toISOString(),
    }),
  ) as { messages: DailyCount[]; warnings: DailyCount[] };
  return {
    days,
    messages: stats.messages ?? [],
    warnings: stats.warnings ?? [],
    series: fillDailySeries(days, stats.messages ?? [], stats.warnings ?? []),
  };
}
