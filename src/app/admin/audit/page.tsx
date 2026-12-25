import type { Metadata } from "next";
import { AuditTable } from "@/components/admin/audit-table";
import { PageHeader } from "@/components/page-parts";
import { requirePageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Audit log" };

export default async function AdminAuditPage() {
  await requirePageAdmin();
  return (
    <>
      <PageHeader eyebrow="Admin" title="Audit log" description="Every administrative action, newest first." />
      <AuditTable />
    </>
  );
}
