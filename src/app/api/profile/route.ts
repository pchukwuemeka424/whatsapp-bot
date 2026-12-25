import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { HttpError, enforceRateLimit, parseBody, requireUser, route } from "@/lib/api";
import { db, unwrap } from "@/lib/db";
import { changePasswordSchema, profileSchema } from "@/lib/validation";
import { TABLES } from "@/models";

export const PATCH = route(async (request) => {
  const user = await requireUser();
  const { fullName, email } = await parseBody(request, profileSchema);
  if (email !== user.email) {
    const taken = unwrap(
      await db().from(TABLES.users).select("id").eq("email", email).neq("id", user.id).maybeSingle(),
    );
    if (taken) throw new HttpError(409, "This email is already in use");
  }
  unwrap(await db().from(TABLES.users).update({ full_name: fullName, email }).eq("id", user.id));
  return NextResponse.json({ success: true });
});

export const POST = route(async (request) => {
  const user = await requireUser();
  enforceRateLimit(`password:${user.id}`, 5, 15 * 60_000);
  const { currentPassword, newPassword } = await parseBody(request, changePasswordSchema);
  const record = unwrap(
    await db().from(TABLES.users).select("password_hash").eq("id", user.id).maybeSingle(),
  ) as { password_hash: string } | null;
  if (!record || !(await bcrypt.compare(currentPassword, record.password_hash))) {
    throw new HttpError(400, "Current password is incorrect");
  }
  unwrap(
    await db()
      .from(TABLES.users)
      .update({ password_hash: await bcrypt.hash(newPassword, 12) })
      .eq("id", user.id),
  );
  return NextResponse.json({ success: true });
});
