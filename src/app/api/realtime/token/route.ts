import { SignJWT } from "jose";
import { NextResponse } from "next/server";
import { requireUser, route } from "@/lib/api";
import { env } from "@/lib/env";

const TOKEN_TTL_SECONDS = 60 * 60;

/**
 * Issues a short-lived Supabase JWT for Realtime. `sub` and `app_role` are what the RLS
 * policies check, so each browser only receives change events for rows it may see.
 */
export const GET = route(async () => {
  const user = await requireUser();
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + TOKEN_TTL_SECONDS;
  const token = await new SignJWT({ role: "authenticated", app_role: user.role })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setSubject(user.id)
    .setAudience("authenticated")
    .setIssuedAt(now)
    .setExpirationTime(expiresAt)
    .sign(new TextEncoder().encode(env.SUPABASE_JWT_SECRET));

  return NextResponse.json(
    { token, expiresAt, url: env.SUPABASE_URL, anonKey: env.SUPABASE_ANON_KEY },
    { headers: { "Cache-Control": "no-store" } },
  );
});
