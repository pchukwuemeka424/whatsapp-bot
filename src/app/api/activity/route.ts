import { NextResponse } from "next/server";
import { requireUser, route } from "@/lib/api";
import { listActivity } from "@/lib/services/activity";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

export const GET = route(async (request) => {
  const user = await requireUser();
  const params = request.nextUrl.searchParams;
  const parsedLimit = Number.parseInt(params.get("limit") ?? String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT;
  const limit = Math.min(MAX_LIMIT, Math.max(1, parsedLimit));
  const offset = Math.max(0, Number.parseInt(params.get("offset") ?? "0", 10) || 0);
  return NextResponse.json(await listActivity({ userId: user.id, isAdmin: false, limit, offset }));
});
