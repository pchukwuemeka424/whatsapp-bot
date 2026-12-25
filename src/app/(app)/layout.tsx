import { AppShell } from "@/components/app-shell";
import { requirePageUser } from "@/lib/session";

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  return (
    <AppShell variant="user" user={{ id: user.id, fullName: user.fullName, email: user.email, role: user.role }}>
      {children}
    </AppShell>
  );
}
