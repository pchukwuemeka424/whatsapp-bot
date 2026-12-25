import { NextResponse } from "next/server";
import { getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { camelize, camelizeAll } from "@/lib/case";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { blockedWordSchema } from "@/lib/validation";
import { TABLES, type BlockedWord } from "@/models";

export const GET = route(async (_request, { params }: RouteContext<"/api/devices/[id]/blocked-words">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const [own, global] = await Promise.all([
    db().from(TABLES.blockedWords).select("*").eq("device_id", device.id).order("created_at", { ascending: false }),
    db().from(TABLES.blockedWords).select("*").is("device_id", null).order("word", { ascending: true }),
  ]);
  return NextResponse.json({
    words: camelizeAll<BlockedWord>(unwrap(own)),
    globalWords: camelizeAll<BlockedWord>(unwrap(global)),
  });
});

export const POST = route(async (request, { params }: RouteContext<"/api/devices/[id]/blocked-words">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const data = await parseBody(request, blockedWordSchema);
  const row = unwrapRow(
    await db()
      .from(TABLES.blockedWords)
      .insert({
        device_id: device.id,
        created_by: user.id,
        word: data.word,
        exact_match: data.exactMatch,
        case_sensitive: data.caseSensitive,
        action: data.action,
        replacement_text: data.replacementText,
      })
      .select()
      .single(),
  );
  return NextResponse.json({ word: camelize<BlockedWord>(row) }, { status: 201 });
});
