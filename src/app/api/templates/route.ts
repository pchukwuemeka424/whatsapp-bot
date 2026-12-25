import { NextResponse } from "next/server";
import { parseBody, requireUser, route } from "@/lib/api";
import { camelize, camelizeAll } from "@/lib/case";
import { db, unwrap, unwrapRow } from "@/lib/db";
import type { MessageTemplateDTO } from "@/lib/types";
import { templateSchema } from "@/lib/validation";
import { TABLES } from "@/models";

export const GET = route(async () => {
  const user = await requireUser();
  const rows = unwrap(
    await db().from(TABLES.templates).select("*").eq("user_id", user.id).order("created_at", { ascending: false }),
  );
  return NextResponse.json({ items: camelizeAll<MessageTemplateDTO>(rows) });
});

export const POST = route(async (request) => {
  const user = await requireUser();
  const data = await parseBody(request, templateSchema);
  const row = unwrapRow(
    await db().from(TABLES.templates).insert({ user_id: user.id, name: data.name, body: data.body }).select().single(),
  );
  return NextResponse.json({ item: camelize<MessageTemplateDTO>(row) }, { status: 201 });
});
