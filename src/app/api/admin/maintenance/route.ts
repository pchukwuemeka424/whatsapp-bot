import { NextResponse } from "next/server";
import { z } from "zod";
import { audit, parseBody, requireAdmin, route } from "@/lib/api";
import { getEngine } from "@/lib/whatsapp/runtime";

const schema = z.object({ action: z.enum(["cleanup-sessions"]) });

export const POST = route(async (request) => {
  const admin = await requireAdmin();
  const { action } = await parseBody(request, schema);
  const removed = await getEngine().cleanupOrphanedSessions();
  await audit(admin, `maintenance.${action}`, undefined, { removed: removed.length });
  return NextResponse.json({ success: true, removed: removed.length });
});
