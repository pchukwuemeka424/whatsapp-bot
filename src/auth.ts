import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { camelize } from "@/lib/case";
import { db, unwrap } from "@/lib/db";
import { env } from "@/lib/env";
import { checkRateLimit, clientIp } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validation";
import { TABLES, type UserWithPassword } from "@/models";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt", maxAge: env.SESSION_MAX_AGE },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        identifier: { label: "Email or username" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { identifier, password } = parsed.data;

        const limit = checkRateLimit(`login:${clientIp(request.headers)}:${identifier}`, 10, 15 * 60_000);
        if (!limit.ok) return null;

        const column = identifier.includes("@") ? "email" : "username";
        const row = unwrap(await db().from(TABLES.users).select("*").eq(column, identifier).maybeSingle());
        const user = row ? camelize<UserWithPassword>(row) : null;
        if (!user || !user.isActive) return null;
        if (!(await bcrypt.compare(password, user.passwordHash))) return null;

        void db()
          .from(TABLES.users)
          .update({ last_login: new Date().toISOString() })
          .eq("id", user.id)
          .then(({ error }) => error && console.error("Failed to record last login", error));

        return {
          id: user.id,
          name: user.fullName,
          email: user.email,
          role: user.role,
          username: user.username,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.username = user.username;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.id ?? "";
      session.user.role = token.role ?? "user";
      session.user.username = token.username ?? "";
      return session;
    },
  },
});
