import { NextResponse } from "next/server";
import { HttpError, assertUuid, parseBody, requireUser, route } from "@/lib/api";
import { camelize, snakeify } from "@/lib/case";
import { db, unwrap } from "@/lib/db";
import type { MessageTemplateDTO } from "@/lib/types";
import { templateSchema } from "@/lib/validation";
import { TABLES } from "@/models";

type Context = { params: Promise<{ id: string }> };

export const PATCH = route(async (request, { params }: Context) => {
  const user = await requireUser();
  const { id } = await params;
  assertUuid(id, "Template");
  const data = await parseBody(request, templateSchema);
  const row = unwrap(
    await db().from(TABLES.templates).update(snakeify(data)).eq("id", id).eq("user_id", user.id).select().maybeSingle(),
  );
  if (!row) throw new HttpError(404, "Template not found");
  return NextResponse.json({ item: camelize<MessageTemplateDTO>(row) });
});

export const DELETE = route(async (_request, { params }: Context) => {
  const user = await requireUser();
  const { id } = await params;
  assertUuid(id, "Template");
  const deleted = unwrap(await db().from(TABLES.templates).delete().eq("id", id).eq("user_id", user.id).select("id"));
  if (!deleted?.length) throw new HttpError(404, "Template not found");
  return NextResponse.json({ success: true });
});
