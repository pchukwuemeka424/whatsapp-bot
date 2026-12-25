import { NextResponse } from "next/server";
import { HttpError, getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { camelize } from "@/lib/case";
import { db, unwrapRow } from "@/lib/db";
import { listSchedules } from "@/lib/services/schedules";
import type { ScheduledMessageDTO } from "@/lib/types";
import { scheduleSchema } from "@/lib/validation";
import { isAdminRole, TABLES } from "@/models";

export const GET = route(async () => {
  const user = await requireUser();
  return NextResponse.json({ items: await listSchedules(user.id, isAdminRole(user.role)) });
});

export const POST = route(async (request) => {
  const user = await requireUser();
  const data = await parseBody(request, scheduleSchema);
  const device = await getAccessibleDevice(user, data.deviceId);
  const when = new Date(data.scheduledAt);
  if (Number.isNaN(when.getTime())) throw new HttpError(400, "Choose a valid date and time");
  if (when.getTime() < Date.now() - 30_000) throw new HttpError(400, "Schedule the message in the future");
  const row = unwrapRow(
    await db()
      .from(TABLES.schedules)
      .insert({
        user_id: device.userId,
        device_id: device.id,
        template_id: data.templateId ?? null,
        phone_number: data.phoneNumber,
        body: data.body,
        scheduled_at: when.toISOString(),
        status: "pending",
      })
      .select()
      .single(),
  );
  return NextResponse.json({ item: camelize<ScheduledMessageDTO>(row) }, { status: 201 });
});
