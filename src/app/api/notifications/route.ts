import { NextResponse } from "next/server";
import { parseBody, requireUser, route } from "@/lib/api";
import { listNotifications, markNotificationsRead } from "@/lib/services/notifications";
import { notificationReadSchema } from "@/lib/validation";

export const GET = route(async () => {
  const user = await requireUser();
  return NextResponse.json({ items: await listNotifications(user.id) });
});

export const PATCH = route(async (request) => {
  const user = await requireUser();
  const body = await parseBody(request, notificationReadSchema);
  await markNotificationsRead(user.id, body.ids, body.all);
  return NextResponse.json({ success: true });
});
