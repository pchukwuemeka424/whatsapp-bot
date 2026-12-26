import { NextResponse } from "next/server";
import { audit, pagination, parseBody, requireAdmin, route } from "@/lib/api";
import { camelize } from "@/lib/case";
import { db, ilikePattern, searchQuery, unwrapRow } from "@/lib/db";
import { pageRange, toPage } from "@/lib/services/logs";
import { getBlockedWordStats } from "@/lib/services/stats";
import { blockedWordSchema } from "@/lib/validation";
import { FILTER_ACTIONS, TABLES, type BlockedWord } from "@/models";

export const GET = route(async (request) => {
  await requireAdmin();
  const search = request.nextUrl.searchParams;
  if (search.get("stats")) return NextResponse.json(await getBlockedWordStats());

  const page = pagination(request);
  let query = db().from("wa_blocked_words_with_device").select("*", { count: "exact" });
  const scope = search.get("scope");
  if (scope === "global") query = query.is("device_id", null);
  if (scope === "device") query = query.not("device_id", "is", null);
  const action = search.get("action");
  if (FILTER_ACTIONS.includes(action as never)) query = query.eq("action", action as string);
  const q = searchQuery(search.get("q"));
  if (q) query = query.ilike("word", ilikePattern(q));

  const result = await query.order("created_at", { ascending: false }).range(...pageRange(page));
  return NextResponse.json(toPage<BlockedWord>(result, page));
});

export const POST = route(async (request) => {
  const admin = await requireAdmin();
  const data = await parseBody(request, blockedWordSchema);
  const word = camelize<BlockedWord>(
    unwrapRow(
      await db()
        .from(TABLES.blockedWords)
        .insert({
          device_id: null,
          created_by: admin.id,
          word: data.word,
          exact_match: data.exactMatch,
          case_sensitive: data.caseSensitive,
          action: data.action,
          replacement_text: data.replacementText,
        })
        .select()
        .single(),
    ),
  );
  await audit(admin, "blocked-word.create", { type: "blocked-word", id: word.id }, { word: word.word });
  return NextResponse.json({ word }, { status: 201 });
});
