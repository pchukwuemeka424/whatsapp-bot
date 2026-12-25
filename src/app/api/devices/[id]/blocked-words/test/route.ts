import { NextResponse } from "next/server";
import { getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { loadRules } from "@/lib/services/filter-rules";
import { filterTestSchema } from "@/lib/validation";
import { applyFilter } from "@/lib/whatsapp/filter";

export const POST = route(async (request, { params }: RouteContext<"/api/devices/[id]/blocked-words/test">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const { text } = await parseBody(request, filterTestSchema);
  const result = applyFilter(await loadRules(device.id), text);
  return NextResponse.json({ result });
});
