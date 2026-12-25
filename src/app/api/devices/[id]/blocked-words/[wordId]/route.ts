import { NextResponse } from "next/server";
import { HttpError, assertUuid, getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { camelize, snakeify } from "@/lib/case";
import { db, unwrap } from "@/lib/db";
import { blockedWordUpdateSchema } from "@/lib/validation";
import { TABLES, type BlockedWord } from "@/models";

type Context = RouteContext<"/api/devices/[id]/blocked-words/[wordId]">;

export const PATCH = route(async (request, { params }: Context) => {
  const { id, wordId } = await params;
  const user = await requireUser();
  const device = await getAccessibleDevice(user, id);
  assertUuid(wordId, "Word");
  const patch = await parseBody(request, blockedWordUpdateSchema);
  if (patch.action && patch.action !== "replace") patch.replacementText = null;
  const row = unwrap(
    await db()
      .from(TABLES.blockedWords)
      .update(snakeify(patch))
      .eq("id", wordId)
      .eq("device_id", device.id)
      .select()
      .maybeSingle(),
  );
  if (!row) throw new HttpError(404, "Word not found");
  return NextResponse.json({ word: camelize<BlockedWord>(row) });
});

export const DELETE = route(async (_request, { params }: Context) => {
  const { id, wordId } = await params;
  const user = await requireUser();
  const device = await getAccessibleDevice(user, id);
  assertUuid(wordId, "Word");
  const deleted = unwrap(
    await db().from(TABLES.blockedWords).delete().eq("id", wordId).eq("device_id", device.id).select("id"),
  );
  if (!deleted?.length) throw new HttpError(404, "Word not found");
  return NextResponse.json({ success: true });
});
