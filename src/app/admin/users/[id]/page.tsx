import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminActivityTable } from "@/components/admin/activity-table";
import { UserDetailActions } from "@/components/admin/user-detail-actions";
import { DeviceCard } from "@/components/devices/device-card";
import { LiveRefresh } from "@/components/live-refresh";
import { BackLink, EmptyState, PageHeader, StatCard } from "@/components/page-parts";
import { isUuid } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requirePageAdmin } from "@/lib/session";
import { countForDevices, getUserById, listUserDevices, TABLES } from "@/models";

export const metadata: Metadata = { title: "User details" };

export default async function AdminUserDetailPage({ params }: PageProps<"/admin/users/[id]">) {
  const admin = await requirePageAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const user = await getUserById(id);
  if (!user) notFound();

  const devices = await listUserDevices(user.id);
  const deviceIds = devices.map((d) => d.id);
  const [messages, warnings] = await Promise.all([
    countForDevices(TABLES.messageLogs, deviceIds),
    countForDevices(TABLES.warnings, deviceIds),
  ]);

  return (
    <>
      <LiveRefresh subscriptions={[{ table: "wa_devices", filter: `user_id=eq.${user.id}` }]} />
      <BackLink href="/admin/users">All users</BackLink>
      <PageHeader
        eyebrow="User"
        title={user.fullName}
        description={`@${user.username} · ${user.email} · joined ${formatDate(user.createdAt)} · last login ${formatDate(user.lastLogin)}`}
        actions={
          <UserDetailActions
            user={{ id: user.id, username: user.username, role: user.role, isActive: user.isActive }}
            currentUserId={admin.id}
            isSuperAdmin={admin.role === "super_admin"}
          />
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Devices" value={devices.length} />
        <StatCard label="Logged messages" value={messages} />
        <StatCard label="Filter events" value={warnings} />
      </div>
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">Devices</h2>
        {devices.length === 0 ? (
          <EmptyState title="No devices">This user has not linked a WhatsApp line yet.</EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {devices.map((device) => (
              <DeviceCard key={device.id} device={device} href={`/admin/devices/${device.id}`} />
            ))}
          </div>
        )}
      </section>
      <section className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Activity</h2>
          <Link href={`/admin/activity?userId=${user.id}`} className="text-sm text-primary underline-offset-4 hover:underline">
            Open full feed
          </Link>
        </div>
        <AdminActivityTable lockedUserId={user.id} />
      </section>
    </>
  );
}
