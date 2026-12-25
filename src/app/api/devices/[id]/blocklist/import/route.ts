import { NextResponse } from "next/server";
import { getAccessibleDevice, parseBody, requireUser, route } from "@/lib/api";
import { parseContactCsv } from "@/lib/csv";
import { db, unwrap } from "@/lib/db";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { blocklistImportSchema } from "@/lib/validation";
import { TABLES } from "@/models";

export const POST = route(async (request, { params }: RouteContext<"/api/devices/[id]/blocklist/import">) => {
  const user = await requireUser();
  const device = await getAccessibleDevice(user, (await params).id);
  const { csv, isExcluded, commit } = await parseBody(request, blocklistImportSchema);
  const parsed = parseContactCsv(csv);
  const valid: { phoneNumber: string; contactName: string | null; reason: string | null }[] = [];
  const invalid: { line: number; value: string; error: string }[] = [];
  parsed.forEach((row, index) => {
    if (!isValidPhone(row.phoneNumber)) {
      invalid.push({ line: index + 1, value: row.phoneNumber, error: "Invalid phone number" });
      return;
    }
    valid.push({ ...row, phoneNumber: normalizePhone(row.phoneNumber) });
  });

  if (commit && valid.length > 0) {
    unwrap(
      await db()
        .from(TABLES.blocklist)
        .upsert(
          valid.map((row) => ({
            device_id: device.id,
            phone_number: row.phoneNumber,
            contact_name: row.contactName,
            reason: row.reason,
            is_excluded: isExcluded,
          })),
          { onConflict: "device_id,phone_number" },
        ),
    );
  }

  return NextResponse.json({ valid, invalid, imported: commit ? valid.length : 0 });
});
