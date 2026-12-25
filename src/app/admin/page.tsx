import type { Metadata } from "next";
import Link from "next/link";
import { DashboardAnalytics } from "@/components/dashboard-analytics";
import { MetricStrip } from "@/components/dashboard/metric-strip";
import { LiveRefresh } from "@/components/live-refresh";
import { EmptyState, PageHeader } from "@/components/page-parts";
import { ActionBadge, StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { camelizeAll } from "@/lib/case";
import { db, unwrap } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { listActivity } from "@/lib/services/activity";
import { listWarnings } from "@/lib/services/logs";
import { getSystemStats } from "@/lib/services/stats";
import { requirePageAdmin } from "@/lib/session";
import { DEVICE_STATUSES } from "@/models";
import type { UserDTO } from "@/lib/types";

export const metadata: Metadata = { title: "Admin overview" };

export default async function AdminOverviewPage() {
  const admin = await requirePageAdmin();
  const [stats, recent, activity, userRows] = await Promise.all([
    getSystemStats(),
    listWarnings({ page: 1, limit: 8, skip: 0 }),
    listActivity({ userId: admin.id, isAdmin: true, limit: 8, deviceBase: "/admin/devices" }),
    db().from("wa_users_with_device_counts").select("*").order("created_at", { ascending: false }).limit(6),
  ]);
  const users = camelizeAll<UserDTO & { deviceCount: number; connectedCount: number }>(
    unwrap(userRows) as Record<string, unknown>[],
  );
  const connected = stats.devicesByStatus.connected ?? 0;

  return (
    <>
      <LiveRefresh
        subscriptions={[
          { table: "wa_devices" },
          { table: "wa_warnings", event: "INSERT" },
          { table: "wa_message_logs", event: "INSERT" },
        ]}
      />
      <PageHeader
        eyebrow="Admin"
        title="Overview"
        description="Manage every account, device, and activity stream from one console."
        actions={
          <>
            <Link
              href="/admin/users"
              className="inline-flex h-10 items-center justify-center rounded-full border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
            >
              Manage users
            </Link>
            <Link
              href="/admin/activity"
              className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Manage activity
            </Link>
          </>
        }
      />
      <MetricStrip
        items={[
          { label: "Users", value: stats.users, hint: `${stats.activeUsers} active`, href: "/admin/users" },
          { label: "Devices", value: stats.devices, hint: `${connected} connected`, href: "/admin/devices" },
          { label: "Connected", value: connected, hint: "Live sessions", href: "/admin/devices?status=connected" },
          { label: "Messages", value: stats.messages24h, hint: "Last 24 hours", href: "/admin/messages" },
          { label: "Filter events", value: stats.warnings24h, hint: "Last 24 hours", href: "/admin/messages" },
          { label: "Blocked words", value: stats.blockedWords, hint: `${stats.globalWords} global`, href: "/admin/blocked-words" },
        ]}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.7fr)]">
        <DashboardAnalytics scope="all" />
        <section className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
          <div className="px-5 py-4">
            <h2 className="font-heading text-lg font-semibold">Devices by status</h2>
            <p className="mt-1 text-sm text-muted-foreground">Jump into the fleet filtered by connection state.</p>
          </div>
          <ul>
            {DEVICE_STATUSES.map((status) => (
              <li key={status} className="border-t border-border/70">
                <Link
                  href={`/admin/devices?status=${status}`}
                  className="flex items-center justify-between px-5 py-3 hover:bg-muted/40"
                >
                  <StatusBadge status={status} />
                  <span className="font-heading text-lg font-semibold">{stats.devicesByStatus[status] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
          <div className="flex items-start justify-between gap-4 px-5 py-4">
            <div>
              <h2 className="font-heading text-lg font-semibold">Users</h2>
              <p className="mt-1 text-sm text-muted-foreground">Newest accounts and their device counts.</p>
            </div>
            <Link href="/admin/users" className="text-sm text-primary underline-offset-4 hover:underline">
              Manage all
            </Link>
          </div>
          {users.length === 0 ? (
            <div className="border-t border-border/70 p-5">
              <EmptyState title="No users yet">Accounts will appear here after registration.</EmptyState>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">User</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Devices</TableHead>
                  <TableHead className="pr-5">Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id}>
                    <TableCell className="pl-5">
                      <Link href={`/admin/users/${user.id}`} className="grid hover:underline">
                        <span className="font-medium">{user.fullName}</span>
                        <span className="text-xs text-muted-foreground">@{user.username}</span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{user.isActive ? "Active" : "Inactive"}</Badge>
                    </TableCell>
                    <TableCell>
                      {user.deviceCount}
                      <span className="text-xs text-muted-foreground"> ({user.connectedCount} online)</span>
                    </TableCell>
                    <TableCell className="pr-5 text-muted-foreground">{timeAgo(user.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
        <section className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
          <div className="flex items-start justify-between gap-4 px-5 py-4">
            <div>
              <h2 className="font-heading text-lg font-semibold">Recent activity</h2>
              <p className="mt-1 text-sm text-muted-foreground">Messages, filters and device changes from every user.</p>
            </div>
            <Link href="/admin/activity" className="text-sm text-primary underline-offset-4 hover:underline">
              View all
            </Link>
          </div>
          {activity.items.length === 0 ? (
            <div className="border-t border-border/70 p-5">
              <EmptyState title="No activity yet">Events will show here as users run their devices.</EmptyState>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">User</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Activity</TableHead>
                  <TableHead className="pr-5">When</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activity.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="pl-5">
                      {item.userId ? (
                        <Link href={`/admin/users/${item.userId}`} className="hover:underline">
                          {item.userName ?? "Unknown"}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="capitalize">
                        {item.kind}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[14rem] truncate">{item.title}</TableCell>
                    <TableCell className="pr-5 text-muted-foreground">{timeAgo(item.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </section>
      </div>
      <section className="overflow-hidden rounded-xl bg-card ring-1 ring-foreground/10">
        <div className="flex items-start justify-between gap-4 px-5 py-4">
          <div>
            <h2 className="font-heading text-lg font-semibold">Recent filter events</h2>
            <p className="mt-1 text-sm text-muted-foreground">Latest matches from every device.</p>
          </div>
          <Link href="/admin/messages" className="text-sm text-primary underline-offset-4 hover:underline">
            View all
          </Link>
        </div>
        {recent.items.length === 0 ? (
          <div className="border-t border-border/70 p-5">
            <EmptyState title="No filter events yet">Matches will show here as devices process messages.</EmptyState>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Device</TableHead>
                <TableHead>Sender</TableHead>
                <TableHead>Word</TableHead>
                <TableHead>Action</TableHead>
                <TableHead className="pr-5">When</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.items.map((w) => (
                <TableRow key={w.id}>
                  <TableCell className="pl-5">{w.deviceName ?? "Deleted"}</TableCell>
                  <TableCell className="font-mono text-xs">+{w.phoneNumber}</TableCell>
                  <TableCell>{w.word}</TableCell>
                  <TableCell>
                    <ActionBadge action={w.action} />
                  </TableCell>
                  <TableCell className="pr-5 text-muted-foreground">{timeAgo(w.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </section>
    </>
  );
}
