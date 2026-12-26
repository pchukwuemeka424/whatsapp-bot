import { NextResponse } from "next/server";
import { pagination, requireAdmin, route } from "@/lib/api";
import { db, orIlike, searchQuery } from "@/lib/db";
import { pageRange, toPage } from "@/lib/services/logs";
import { ROLES, type User } from "@/models";

type UserRow = User & { deviceCount: number; connectedCount: number };

export const GET = route(async (request) => {
  await requireAdmin();
  const page = pagination(request);
  const search = request.nextUrl.searchParams;

  let query = db().from("wa_users_with_device_counts").select("*", { count: "exact" });
  const q = searchQuery(search.get("q"));
  if (q) query = query.or(orIlike(["username", "email", "full_name"], q));
  const role = search.get("role");
  if (ROLES.includes(role as never)) query = query.eq("role", role as string);
  const status = search.get("status");
  if (status === "active") query = query.eq("is_active", true);
  if (status === "inactive") query = query.eq("is_active", false);

  const result = await query.order("created_at", { ascending: false }).range(...pageRange(page));
  return NextResponse.json(toPage<UserRow>(result, page));
});
