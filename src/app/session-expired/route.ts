import { signOut } from "@/auth";

// The session cookie is valid but its user no longer exists or was deactivated. Pages can't
// modify cookies, so they redirect here to clear it; otherwise the proxy keeps redirecting
// the still-"signed in" browser away from /login and back into a protected page.
export async function GET() {
  await signOut({ redirectTo: "/login" });
}
