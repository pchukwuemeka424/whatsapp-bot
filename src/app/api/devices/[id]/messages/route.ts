import { NextResponse } from "next/server";
import { HttpError, enforceRateLimit, getAccessibleDevice, pagination, parseBody, requireUser, route } from "@/lib/api";
import { listMessages } from "@/lib/services/logs";
import { sendMessageSchema } from "@/lib/validation";
import { EngineUnavailableError, getEngine } from "@/lib/whatsapp/runtime";

export const GET = route(async (request, { params }: RouteContext<"/api/devices/[id]/messages">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const search = request.nextUrl.searchParams;
  const result = await listMessages({
    ...pagination(request),
    device: device.id,
    q: search.get("q"),
    direction: search.get("direction"),
    flag: search.get("flag"),
  });
  return NextResponse.json(result);
});

export const POST = route(async (request, { params }: RouteContext<"/api/devices/[id]/messages">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  enforceRateLimit(`send:${device.id}`, 20, 60_000);
  const { to, message } = await parseBody(request, sendMessageSchema);
  try {
    await getEngine().sendMessage(device.sessionId, to, message);
  } catch (error) {
    if (error instanceof HttpError || error instanceof EngineUnavailableError) throw error;
    throw new HttpError(400, error instanceof Error ? error.message : "Failed to send message");
  }
  return NextResponse.json({ success: true });
});
