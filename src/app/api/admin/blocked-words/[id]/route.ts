import { NextResponse } from "next/server";
import { HttpError, assertUuid, audit, parseBody, requireAdmin, route } from "@/lib/api";
import { camelize, snakeify } from "@/lib/case";
import { db, unwrap } from "@/lib/db";
import { blockedWordUpdateSchema } from "@/lib/validation";
import { TABLES, type BlockedWord } from "@/models";

type Context = RouteContext<"/api/admin/blocked-words/[id]">;

export const PATCH = route(async (request, { params }: Context) => {
  const admin = await requireAdmin();
  const { id } = await params;
  assertUuid(id, "Word");
  const patch = await parseBody(request, blockedWordUpdateSchema);
  if (patch.action && patch.action !== "replace") patch.replacementText = null;
  const row = unwrap(
    await db().from(TABLES.blockedWords).update(snakeify(patch)).eq("id", id).select().maybeSingle(),
  );
  if (!row) throw new HttpError(404, "Word not found");
  const word = camelize<BlockedWord>(row);
  await audit(admin, "blocked-word.update", { type: "blocked-word", id }, { word: word.word, patch });
  return NextResponse.json({ word });
});

export const DELETE = route(async (_request, { params }: Context) => {
  const admin = await requireAdmin();
  const { id } = await params;
  assertUuid(id, "Word");
  const row = unwrap(await db().from(TABLES.blockedWords).delete().eq("id", id).select("word").maybeSingle()) as {
    word: string;
  } | null;
  if (!row) throw new HttpError(404, "Word not found");
  await audit(admin, "blocked-word.delete", { type: "blocked-word", id }, { word: row.word });
  return NextResponse.json({ success: true });
});
