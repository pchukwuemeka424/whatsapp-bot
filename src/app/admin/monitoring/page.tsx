import type { Metadata } from "next";
import { MonitoringPanel } from "@/components/admin/monitoring-panel";
import { PageHeader } from "@/components/page-parts";
import { requirePageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Monitoring" };

export default async function AdminMonitoringPage() {
  await requirePageAdmin();
  return (
    <>
      <PageHeader eyebrow="Admin" title="Monitoring" description="Live server health and active WhatsApp sessions." />
      <MonitoringPanel />
    </>
  );
}
