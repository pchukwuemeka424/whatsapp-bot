import { NextResponse } from "next/server";
import { getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import { blocklistBulkDeleteSchema } from "@/lib/validation";
import { TABLES } from "@/models";

export const POST = route(async (request, { params }: RouteContext<"/api/devices/[id]/blocklist/bulk">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const { ids } = await parseBody(request, blocklistBulkDeleteSchema);
  const deleted = unwrap(
    await db().from(TABLES.blocklist).delete().eq("device_id", device.id).in("id", ids).select("id"),
  );
  return NextResponse.json({ removed: deleted?.length ?? 0 });
});
