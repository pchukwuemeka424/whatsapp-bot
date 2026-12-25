import { notFound } from "next/navigation";
import { isUuid } from "./db";
import type { CurrentUser } from "./session";
import { getDeviceById, isAdminRole } from "@/models";

/** Page-level counterpart of getAccessibleDevice: 404s instead of throwing an HTTP error. */
export async function loadDeviceForPage(user: CurrentUser, id: string) {
  if (!isUuid(id)) notFound();
  const device = await getDeviceById(id);
  if (!device || (device.userId !== user.id && !isAdminRole(user.role))) notFound();
  return device;
}
