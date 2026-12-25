import { NextResponse } from "next/server";
import { getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { camelize, camelizeAll } from "@/lib/case";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { blocklistSchema } from "@/lib/validation";
import { TABLES, type BlocklistEntry } from "@/models";

export const GET = route(async (_request, { params }: RouteContext<"/api/devices/[id]/blocklist">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const rows = unwrap(
    await db().from(TABLES.blocklist).select("*").eq("device_id", device.id).order("created_at", { ascending: false }),
  );
  return NextResponse.json({ entries: camelizeAll<BlocklistEntry>(rows) });
});

export const POST = route(async (request, { params }: RouteContext<"/api/devices/[id]/blocklist">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const data = await parseBody(request, blocklistSchema);

  const existing = unwrap(
    await db()
      .from(TABLES.blocklist)
      .select("id")
      .eq("device_id", device.id)
      .eq("phone_number", data.phoneNumber)
      .maybeSingle(),
  ) as { id: string } | null;

  if (existing) {
    const row = unwrapRow(
      await db()
        .from(TABLES.blocklist)
        .update({
          is_excluded: data.isExcluded,
          contact_name: data.contactName,
          reason: data.reason,
        })
        .eq("id", existing.id)
        .select()
        .single(),
    );
    return NextResponse.json({ entry: camelize<BlocklistEntry>(row) });
  }

  const row = unwrapRow(
    await db()
      .from(TABLES.blocklist)
      .insert({
        device_id: device.id,
        phone_number: data.phoneNumber,
        contact_name: data.contactName,
        reason: data.reason,
        is_excluded: data.isExcluded,
      })
      .select()
      .single(),
  );
  return NextResponse.json({ entry: camelize<BlocklistEntry>(row) }, { status: 201 });
});
