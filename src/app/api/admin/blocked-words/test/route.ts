import { NextResponse } from "next/server";
import { z } from "zod";
import { assertUuid, parseBody, requireAdmin, route } from "@/lib/api";
import { loadRules } from "@/lib/services/filter-rules";
import { filterTestSchema } from "@/lib/validation";
import { applyFilter } from "@/lib/whatsapp/filter";

const schema = filterTestSchema.extend({ deviceId: z.string().optional().nullable() });

export const POST = route(async (request) => {
  await requireAdmin();
  const { text, deviceId } = await parseBody(request, schema);
  if (deviceId) assertUuid(deviceId, "Device");
  const result = applyFilter(await loadRules(deviceId || null), text);
  return NextResponse.json({ result });
});
