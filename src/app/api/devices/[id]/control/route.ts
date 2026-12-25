import { NextResponse } from "next/server";
import { audit, enforceRateLimit, getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { deviceControlSchema } from "@/lib/validation";
import { getEngine } from "@/lib/whatsapp/runtime";

export const POST = route(async (request, { params }: RouteContext<"/api/devices/[id]/control">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  enforceRateLimit(`device-control:${device.id}`, 10, 60_000);
  const body = await parseBody(request, deviceControlSchema);
  const engine = getEngine();

  switch (body.action) {
    case "connect":
      await engine.start(device.sessionId);
      break;
    case "pair":
      await engine.pairWithPhone(device.sessionId, body.phoneNumber);
      break;
    case "restart":
      await engine.restart(device.sessionId);
      break;
    case "disconnect":
      await engine.stop(device.sessionId);
      break;
    case "logout":
      await engine.stop(device.sessionId, { logout: true });
      break;
  }

  if (device.userId !== user.id) {
    await audit(user, `device.${body.action}`, { type: "device", id: device.id }, { name: device.name });
  }
  return NextResponse.json({ success: true, snapshot: engine.getSnapshot(device.sessionId) });
});
