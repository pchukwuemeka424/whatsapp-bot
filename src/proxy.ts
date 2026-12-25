import { NextResponse } from "next/server";
import { auth } from "@/auth";

const USER_AREAS = ["/dashboard", "/devices", "/profile", "/activity", "/templates", "/schedules", "/help"];
const AUTH_PAGES = ["/login", "/register"];

function isAdmin(role: string | undefined) {
  return role === "admin" || role === "super_admin";
}

// Coarse page guard only; every page and API handler re-checks the session against the DB.
export const proxy = auth((request) => {
  const { pathname } = request.nextUrl;
  const user = request.auth?.user;
  const home = isAdmin(user?.role) ? "/admin" : "/dashboard";

  if (AUTH_PAGES.includes(pathname)) {
    return user ? NextResponse.redirect(new URL(home, request.nextUrl)) : NextResponse.next();
  }

  const needsUser = USER_AREAS.some((area) => pathname === area || pathname.startsWith(`${area}/`));
  const needsAdmin = pathname === "/admin" || pathname.startsWith("/admin/");

  if ((needsUser || needsAdmin) && !user) {
    const login = new URL("/login", request.nextUrl);
    login.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(login);
  }
  if (needsAdmin && !isAdmin(user?.role)) {
    return NextResponse.redirect(new URL("/dashboard", request.nextUrl));
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
