import { NextResponse } from "next/server";
import { requireAdmin, route } from "@/lib/api";
import { getRuntimeStats, getSystemStats } from "@/lib/services/stats";

export const GET = route(async () => {
  await requireAdmin();
  return NextResponse.json({ system: await getSystemStats(), runtime: getRuntimeStats() });
});
