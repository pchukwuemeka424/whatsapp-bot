import { NextResponse } from "next/server";
import { HttpError, assertUuid, audit, parseBody, requireAdmin, route } from "@/lib/api";
import { snakeify } from "@/lib/case";
import { db, unwrap } from "@/lib/db";
import { deleteUserDevices } from "@/lib/services/devices";
import { adminUserUpdateSchema } from "@/lib/validation";
import { getUserById, TABLES } from "@/models";

type Context = RouteContext<"/api/admin/users/[id]">;

async function loadTarget(id: string) {
  assertUuid(id, "User");
  const target = await getUserById(id);
  if (!target) throw new HttpError(404, "User not found");
  return target;
}

export const PATCH = route(async (request, { params }: Context) => {
  const admin = await requireAdmin();
  const target = await loadTarget((await params).id);
  const patch = await parseBody(request, adminUserUpdateSchema);

  if (target.id === admin.id) throw new HttpError(400, "You cannot change your own account here");
  if (target.role === "super_admin" && admin.role !== "super_admin") {
    throw new HttpError(403, "Only a super admin can modify another super admin");
  }
  if (patch.role !== undefined && admin.role !== "super_admin") {
    throw new HttpError(403, "Only a super admin can change roles");
  }

  const before = { isActive: target.isActive, role: target.role };
  const after = { isActive: patch.isActive ?? target.isActive, role: patch.role ?? target.role };
  unwrap(await db().from(TABLES.users).update(snakeify(after)).eq("id", target.id));

  await audit(admin, "user.update", { type: "user", id: target.id }, { username: target.username, before, after });
  return NextResponse.json({ user: { id: target.id, ...after } });
});

export const DELETE = route(async (_request, { params }: Context) => {
  const admin = await requireAdmin();
  if (admin.role !== "super_admin") throw new HttpError(403, "Only a super admin can delete users");
  const target = await loadTarget((await params).id);
  if (target.id === admin.id) throw new HttpError(400, "You cannot delete your own account");

  await deleteUserDevices(target.id);
  unwrap(await db().from(TABLES.users).delete().eq("id", target.id));
  await audit(admin, "user.delete", { type: "user", id: target.id }, { username: target.username });
  return NextResponse.json({ success: true });
});
