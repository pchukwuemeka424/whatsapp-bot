import { NextResponse } from "next/server";
import { getAccessibleDevice, pagination, requireUser, route } from "@/lib/api";
import { normalizePhone } from "@/lib/phone";
import { listWarnings, warningStats } from "@/lib/services/logs";

export const GET = route(async (request, { params }: RouteContext<"/api/devices/[id]/warnings">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const search = request.nextUrl.searchParams;

  if (search.get("stats")) {
    const days = Math.min(365, Math.max(1, Number.parseInt(search.get("days") ?? "30", 10) || 30));
    return NextResponse.json(await warningStats(device.id, days));
  }

  const phone = search.get("phone");
  const result = await listWarnings({
    ...pagination(request),
    device: device.id,
    q: search.get("q"),
    action: search.get("action"),
    phone: phone ? normalizePhone(phone) : null,
  });
  return NextResponse.json(result);
});
