import { NextResponse } from "next/server";
import { HttpError, assertUuid, getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { camelize, snakeify } from "@/lib/case";
import { db, unwrap } from "@/lib/db";
import { blocklistUpdateSchema } from "@/lib/validation";
import { TABLES, type BlocklistEntry } from "@/models";

type Context = RouteContext<"/api/devices/[id]/blocklist/[entryId]">;

export const PATCH = route(async (request, { params }: Context) => {
  const { id, entryId } = await params;
  const user = await requireUser();
  const device = await getAccessibleDevice(user, id);
  assertUuid(entryId, "Entry");
  const patch = await parseBody(request, blocklistUpdateSchema);
  const row = unwrap(
    await db()
      .from(TABLES.blocklist)
      .update(snakeify(patch))
      .eq("id", entryId)
      .eq("device_id", device.id)
      .select()
      .maybeSingle(),
  );
  if (!row) throw new HttpError(404, "Entry not found");
  return NextResponse.json({ entry: camelize<BlocklistEntry>(row) });
});

export const DELETE = route(async (_request, { params }: Context) => {
  const { id, entryId } = await params;
  const user = await requireUser();
  const device = await getAccessibleDevice(user, id);
  assertUuid(entryId, "Entry");
  const deleted = unwrap(
    await db().from(TABLES.blocklist).delete().eq("id", entryId).eq("device_id", device.id).select("id"),
  );
  if (!deleted?.length) throw new HttpError(404, "Entry not found");
  return NextResponse.json({ success: true });
});
