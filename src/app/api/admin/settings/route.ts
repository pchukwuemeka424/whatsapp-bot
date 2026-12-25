import { NextResponse } from "next/server";
import { audit, parseBody, requireAdmin, route } from "@/lib/api";
import { getSettings, updateSettings } from "@/lib/settings";
import { settingsSchema } from "@/lib/validation";

export const GET = route(async () => {
  await requireAdmin();
  return NextResponse.json({ settings: await getSettings() });
});

export const PATCH = route(async (request) => {
  const admin = await requireAdmin();
  const patch = await parseBody(request, settingsSchema);
  const settings = await updateSettings(patch);
  await audit(admin, "settings.update", undefined, patch);
  return NextResponse.json({ settings });
});
