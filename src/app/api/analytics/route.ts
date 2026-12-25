import { NextResponse } from "next/server";
import { requireUser, route } from "@/lib/api";
import { dailyCounts } from "@/lib/services/analytics";
import { isAdminRole, listUserDevices } from "@/models";

export const GET = route(async (request) => {
  const user = await requireUser();
  const days = Math.min(90, Math.max(7, Number.parseInt(request.nextUrl.searchParams.get("days") ?? "14", 10) || 14));
  const adminAll = request.nextUrl.searchParams.get("scope") === "all" && isAdminRole(user.role);
  const deviceIds = adminAll ? null : (await listUserDevices(user.id)).map((device) => device.id);
  return NextResponse.json(await dailyCounts(deviceIds, days));
});
