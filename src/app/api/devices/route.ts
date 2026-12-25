import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { HttpError, enforceRateLimit, parseBody, requireUser, route } from "@/lib/api";
import { camelize } from "@/lib/case";
import { db, unwrapRow } from "@/lib/db";
import { logger } from "@/lib/logger";
import { getSettings } from "@/lib/settings";
import { deviceCreateSchema } from "@/lib/validation";
import { getEngine } from "@/lib/whatsapp/runtime";
import { countUserDevices, isAdminRole, listUserDevices, TABLES, type Device } from "@/models";

export const GET = route(async () => {
  const user = await requireUser();
  return NextResponse.json({ devices: await listUserDevices(user.id) });
});

export const POST = route(async (request) => {
  const user = await requireUser();
  enforceRateLimit(`device-create:${user.id}`, 10, 60 * 60_000);
  const { name } = await parseBody(request, deviceCreateSchema);

  const [{ maxDevicesPerUser }, count] = await Promise.all([getSettings(), countUserDevices(user.id)]);
  if (count >= maxDevicesPerUser && !isAdminRole(user.role)) {
    throw new HttpError(400, `You can link at most ${maxDevicesPerUser} devices.`);
  }

  const engine = getEngine();
  const row = unwrapRow(
    await db()
      .from(TABLES.devices)
      .insert({ user_id: user.id, name, session_id: randomUUID(), status: "initializing" })
      .select()
      .single(),
  );
  const device = camelize<Device>(row);
  engine.start(device.sessionId).catch((error) => logger.error({ err: error }, "Failed to start new device"));

  return NextResponse.json({ device }, { status: 201 });
});
