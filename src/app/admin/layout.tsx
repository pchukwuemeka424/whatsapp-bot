import { AppShell } from "@/components/app-shell";
import { requirePageAdmin } from "@/lib/session";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageAdmin();
  return (
    <AppShell variant="admin" user={{ id: user.id, fullName: user.fullName, email: user.email, role: user.role }}>
      {children}
    </AppShell>
  );
}
