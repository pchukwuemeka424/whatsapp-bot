import { NextResponse } from "next/server";
import { parseBody, requireUser, route } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import { getOnboarding } from "@/lib/services/onboarding";
import { onboardingSchema } from "@/lib/validation";
import { TABLES } from "@/models";

export const GET = route(async () => {
  const user = await requireUser();
  return NextResponse.json(await getOnboarding(user.id, user.onboardingDismissed));
});

export const PATCH = route(async (request) => {
  const user = await requireUser();
  const { dismissed } = await parseBody(request, onboardingSchema);
  unwrap(await db().from(TABLES.users).update({ onboarding_dismissed: dismissed }).eq("id", user.id));
  return NextResponse.json(await getOnboarding(user.id, dismissed));
});
