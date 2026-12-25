import type { Metadata } from "next";
import { AdminLogsTabs } from "@/components/admin/logs-tabs";
import { ExportButton, PageHeader } from "@/components/page-parts";
import { requirePageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Messages" };

export default async function AdminMessagesPage() {
  await requirePageAdmin();
  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Messages"
        description="Message logs and filter events from every device."
        actions={
          <>
            <ExportButton href="/api/export?type=messages" label="Export messages" />
            <ExportButton href="/api/export?type=warnings" label="Export filter events" />
          </>
        }
      />
      <AdminLogsTabs />
    </>
  );
}
