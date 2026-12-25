import { NextResponse } from "next/server";
import { HttpError, assertUuid, requireUser, route } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import { isAdminRole, TABLES } from "@/models";

type Context = { params: Promise<{ id: string }> };

export const DELETE = route(async (_request, { params }: Context) => {
  const user = await requireUser();
  const { id } = await params;
  assertUuid(id, "Schedule");
  const row = unwrap(await db().from(TABLES.schedules).select("id, user_id, status").eq("id", id).maybeSingle()) as {
    id: string;
    user_id: string;
    status: string;
  } | null;
  if (!row || (row.user_id !== user.id && !isAdminRole(user.role))) throw new HttpError(404, "Schedule not found");
  if (row.status !== "pending") throw new HttpError(400, "Only pending messages can be cancelled");
  unwrap(await db().from(TABLES.schedules).update({ status: "cancelled" }).eq("id", id));
  return NextResponse.json({ success: true });
});
