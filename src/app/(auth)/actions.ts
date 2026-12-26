"use server";

import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { signIn, signOut } from "@/auth";
import { db, orEq, unwrap } from "@/lib/db";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { connectPathForUser } from "@/lib/services/onboarding";
import { getSettings } from "@/lib/settings";
import { firstIssue, loginSchema, registerSchema } from "@/lib/validation";
import { TABLES } from "@/models";

export interface AuthFormState {
  error?: string;
}

function safeCallbackUrl(value: FormDataEntryValue | null): string {
  const url = typeof value === "string" ? value : "";
  return url.startsWith("/") && !url.startsWith("//") ? url : "/";
}

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  try {
    await signIn("credentials", {
      identifier: parsed.data.identifier,
      password: parsed.data.password,
      redirectTo: safeCallbackUrl(formData.get("callbackUrl")),
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: "Invalid credentials, inactive account, or too many attempts. Please try again." };
    }
    throw error;
  }
  return {};
}

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const settings = await getSettings();
  if (!settings.registrationOpen) return { error: "Registration is currently closed." };

  const limit = checkRateLimit(`register:${clientIp(await headers())}`, 5, 60 * 60_000);
  if (!limit.ok) return { error: "Too many registrations from this address. Try again later." };

  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const { username, email, fullName, password } = parsed.data;

  const [existing, passwordHash] = await Promise.all([
    db()
      .from(TABLES.users)
      .select("email, username")
      .or(orEq([{ column: "email", value: email }, { column: "username", value: username }])),
    bcrypt.hash(password, 12),
  ]);
  const taken = unwrap(existing) as { email: string; username: string }[];
  if (taken.some((u) => u.email === email)) return { error: "An account with this email already exists." };
  if (taken.length > 0) return { error: "This username is already taken." };

  const created = await db()
    .from(TABLES.users)
    .insert({ username, email, full_name: fullName, password_hash: passwordHash })
    .select("id")
    .single();
  if (created.error?.code === "23505") return { error: "This email or username is already taken." };
  const user = unwrap(created) as { id: string };

  try {
    await signIn("credentials", {
      identifier: email,
      password,
      redirectTo: await connectPathForUser(user.id),
    });
  } catch (error) {
    if (error instanceof AuthError) return { error: "Account created. Please sign in." };
    throw error;
  }
  return {};
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
