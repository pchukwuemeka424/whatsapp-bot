import { NextResponse } from "next/server";
import { pagination, requireAdmin, route } from "@/lib/api";
import { db, orIlike, searchQuery } from "@/lib/db";
import { listMessages, listWarnings, pageRange, toPage } from "@/lib/services/logs";
import { TABLES, type AuditLog } from "@/models";

/** Global logs: ?type=messages|warnings|audit */
export const GET = route(async (request) => {
  await requireAdmin();
  const page = pagination(request);
  const search = request.nextUrl.searchParams;
  const q = searchQuery(search.get("q"));

  switch (search.get("type")) {
    case "warnings":
      return NextResponse.json(await listWarnings({ ...page, q, action: search.get("action") }));
    case "audit": {
      let query = db().from(TABLES.auditLogs).select("*", { count: "exact" });
      if (q) query = query.or(orIlike(["action", "actor_name"], q));
      const result = await query.order("created_at", { ascending: false }).range(...pageRange(page));
      return NextResponse.json(toPage<AuditLog>(result, page));
    }
    default:
      return NextResponse.json(
        await listMessages({ ...page, q, direction: search.get("direction"), flag: search.get("flag") }),
      );
  }
});
