import type { Metadata } from "next";
import { AllWordsTable } from "@/components/admin/all-words-table";
import { BlockedWordsManager } from "@/components/devices/blocked-words-manager";
import { EmptyState, PageHeader, StatCard } from "@/components/page-parts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getBlockedWordStats } from "@/lib/services/stats";
import { requirePageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Blocked words" };

export default async function AdminBlockedWordsPage() {
  await requirePageAdmin();
  const stats = await getBlockedWordStats();

  return (
    <>
      <PageHeader
        eyebrow="Admin"
        title="Blocked words"
        description="Global rules apply to every device, on top of each device's own rules."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Block rules" value={stats.byAction.block ?? 0} />
        <StatCard label="Warn rules" value={stats.byAction.warn ?? 0} />
        <StatCard label="Replace rules" value={stats.byAction.replace ?? 0} />
      </div>
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">Global rules</h2>
        <BlockedWordsManager
          listUrl="/api/admin/blocked-words?scope=global&limit=100"
          createUrl="/api/admin/blocked-words"
          itemBaseUrl="/api/admin/blocked-words"
          testUrl="/api/admin/blocked-words/test"
        />
      </section>
      <section className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="grid h-fit gap-4">
          <h2 className="text-lg font-semibold">All rules</h2>
          <AllWordsTable />
        </div>
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Devices with the most rules</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {stats.topDevices.length === 0 && <EmptyState>No device rules yet.</EmptyState>}
            {stats.topDevices.map((d) => (
              <div key={d.deviceId} className="flex justify-between gap-2">
                <span className="truncate">
                  {d.name} <span className="text-muted-foreground">@{d.username}</span>
                </span>
                <span className="font-medium">{d.count}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </>
  );
}
