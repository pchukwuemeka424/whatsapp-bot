import { NextResponse } from "next/server";
import { requireAdmin, route } from "@/lib/api";
import { isUuid, searchQuery } from "@/lib/db";
import { listActivity } from "@/lib/services/activity";

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

export const GET = route(async (request) => {
  const admin = await requireAdmin();
  const params = request.nextUrl.searchParams;
  const parsedLimit = Number.parseInt(params.get("limit") ?? String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT;
  const limit = Math.min(MAX_LIMIT, Math.max(1, parsedLimit));
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const offset = Math.max(0, Number.parseInt(params.get("offset") ?? String((page - 1) * limit), 10) || 0);
  const ownerId = params.get("userId");

  const result = await listActivity({
    userId: admin.id,
    isAdmin: true,
    ownerId: ownerId && isUuid(ownerId) ? ownerId : null,
    kind: params.get("kind"),
    q: searchQuery(params.get("q")),
    limit,
    offset,
    deviceBase: "/admin/devices",
  });

  return NextResponse.json({
    ...result,
    page,
    limit,
  });
});
