import type { Metadata } from "next";
import { AdminActivityTable } from "@/components/admin/activity-table";
import { PageHeader } from "@/components/page-parts";
import { isUuid } from "@/lib/db";
import { requirePageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Activity" };

export default async function AdminActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  await requirePageAdmin();
  const params = await searchParams;
  const userId = typeof params.userId === "string" && isUuid(params.userId) ? params.userId : undefined;

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Activity"
        description="Review messages, filter events and device status across every account."
      />
      <AdminActivityTable initialUserId={userId} />
    </>
  );
}
