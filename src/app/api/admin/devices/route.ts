import { NextResponse } from "next/server";
import { pagination, requireAdmin, route } from "@/lib/api";
import { db, orIlike, searchQuery } from "@/lib/db";
import { pageRange, toPage } from "@/lib/services/logs";
import { DEVICE_STATUSES, type Device } from "@/models";

type DeviceRow = Device & { ownerUsername: string; ownerFullName: string; ownerEmail: string };

export const GET = route(async (request) => {
  await requireAdmin();
  const page = pagination(request);
  const search = request.nextUrl.searchParams;

  let query = db().from("wa_devices_with_owner").select("*", { count: "exact" });
  const status = search.get("status");
  if (DEVICE_STATUSES.includes(status as never)) query = query.eq("status", status as string);
  const q = searchQuery(search.get("q"));
  if (q) query = query.or(orIlike(["name", "phone_number", "owner_username"], q));

  const result = await query.order("created_at", { ascending: false }).range(...pageRange(page));
  return NextResponse.json(toPage<DeviceRow>(result, page));
});
