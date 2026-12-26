import { camelizeAll } from "@/lib/case";
import { db, isUuid, unwrap } from "@/lib/db";
import type { FilterRule } from "@/lib/whatsapp/filter";
import { TABLES, type BlockedWord } from "@/models";

export function toRule(word: BlockedWord): FilterRule {
  return {
    id: word.id,
    word: word.word,
    exactMatch: word.exactMatch,
    caseSensitive: word.caseSensitive,
    action: word.action,
    replacementText: word.replacementText,
  };
}

/** Rules that apply to a device: its own plus every global rule. Pass null for global rules only. */
export async function loadRules(deviceId: string | null): Promise<FilterRule[]> {
  if (deviceId && !isUuid(deviceId)) return [];
  const query = db().from(TABLES.blockedWords).select("*");
  const rows = unwrap(
    await (deviceId ? query.or(`device_id.eq.${deviceId},device_id.is.null`) : query.is("device_id", null)),
  );
  return camelizeAll<BlockedWord>(rows).map(toRule);
}
