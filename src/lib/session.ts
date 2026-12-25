import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { isUuid } from "./db";
import { getUserById, isAdminRole, type User } from "@/models";

export type CurrentUser = Pick<User, "id" | "username" | "email" | "fullName" | "role" | "isActive" | "onboardingDismissed">;

async function resolveSession(): Promise<{ hasSession: boolean; user: CurrentUser | null }> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return { hasSession: false, user: null };
  const user = isUuid(id) ? await getUserById(id).catch(() => null) : null;
  if (!user || !user.isActive) return { hasSession: true, user: null };
  return {
    hasSession: true,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
      isActive: user.isActive,
      onboardingDismissed: user.onboardingDismissed ?? false,
    },
  };
}

/** Resolves the signed-in user from the DB so deactivation and role changes apply immediately. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  return (await resolveSession()).user;
}

export async function requirePageUser(): Promise<CurrentUser> {
  const { hasSession, user } = await resolveSession();
  if (!user) redirect(hasSession ? "/session-expired" : "/login");
  return user;
}

export async function requirePageAdmin(): Promise<CurrentUser> {
  const user = await requirePageUser();
  if (!isAdminRole(user.role)) redirect("/dashboard");
  return user;
}
