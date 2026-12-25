import type { Metadata } from "next";
import { PageHeader } from "@/components/page-parts";
import { SchedulesManager } from "@/components/schedules-manager";
import { requirePageUser } from "@/lib/session";

export const metadata: Metadata = { title: "Schedules" };

export default async function SchedulesPage() {
  await requirePageUser();
  return (
    <>
      <PageHeader
        eyebrow="Outbound"
        title="Schedules"
        description="Queue a one-off text for later. Pending messages can be cancelled before they send."
      />
      <SchedulesManager />
    </>
  );
}
