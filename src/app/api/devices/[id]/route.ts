import { NextResponse } from "next/server";
import { audit, getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { camelize, snakeify } from "@/lib/case";
import { db, unwrapRow } from "@/lib/db";
import { deleteDeviceCascade } from "@/lib/services/devices";
import { deviceUpdateSchema } from "@/lib/validation";
import { TABLES, type Device } from "@/models";

export const GET = route(async (_request, { params }: RouteContext<"/api/devices/[id]">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  return NextResponse.json({ device });
});

export const PATCH = route(async (request, { params }: RouteContext<"/api/devices/[id]">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const patch = await parseBody(request, deviceUpdateSchema);
  const row = unwrapRow(await db().from(TABLES.devices).update(snakeify(patch)).eq("id", device.id).select().single());
  return NextResponse.json({ device: camelize<Device>(row) });
});

export const DELETE = route(async (_request, { params }: RouteContext<"/api/devices/[id]">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  await deleteDeviceCascade(device);
  if (device.userId !== user.id) {
    await audit(user, "device.delete", { type: "device", id: device.id }, { name: device.name });
  }
  return NextResponse.json({ success: true });
});
