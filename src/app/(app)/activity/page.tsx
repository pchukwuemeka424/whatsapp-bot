import type { Metadata } from "next";
import { ActivityFeed } from "@/components/activity-feed";
import { PageHeader } from "@/components/page-parts";
import { requirePageUser } from "@/lib/session";

export const metadata: Metadata = { title: "Activity" };

export default async function ActivityPage() {
  await requirePageUser();
  return (
    <>
      <PageHeader
        eyebrow="Timeline"
        title="Activity"
        description="Device status, messages and filter events in one feed."
      />
      <ActivityFeed />
    </>
  );
}
