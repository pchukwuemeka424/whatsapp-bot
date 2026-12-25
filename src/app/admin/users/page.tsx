import type { Metadata } from "next";
import { UsersTable } from "@/components/admin/users-table";
import { PageHeader } from "@/components/page-parts";
import { requirePageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Users" };

export default async function AdminUsersPage() {
  const admin = await requirePageAdmin();
  return (
    <>
      <PageHeader eyebrow="Admin" title="Users" description="Manage accounts, access and roles." />
      <UsersTable currentUserId={admin.id} isSuperAdmin={admin.role === "super_admin"} />
    </>
  );
}
