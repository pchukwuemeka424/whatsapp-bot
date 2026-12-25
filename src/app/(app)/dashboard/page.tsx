import type { Metadata } from "next";
import Link from "next/link";
import { Ban, Link2, Plus, Smartphone } from "lucide-react";
import { ActivityFeed } from "@/components/activity-feed";
import { AttentionPanel } from "@/components/dashboard/attention-panel";
import { filtersHrefFor, ManageFiltersCard } from "@/components/dashboard/manage-filters-card";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { DashboardStatCards } from "@/components/dashboard/stat-cards";
import { DashboardAnalytics } from "@/components/dashboard-analytics";
import { DeviceFleet } from "@/components/devices/device-fleet";
import { LiveRefresh } from "@/components/live-refresh";
import { OnboardingCard } from "@/components/onboarding-card";
import { PageHeader } from "@/components/page-parts";
import { requirePageUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { isAdminRole, listUserDevices } from "@/models";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requirePageUser();
  const [devices, settings] = await Promise.all([listUserDevices(user.id), getSettings()]);
  const admin = isAdminRole(user.role);

  const connected = devices.filter((d) => d.status === "connected").length;
  const atLimit = devices.length >= settings.maxDevicesPerUser && !admin;

  return (
    <>
      <LiveRefresh subscriptions={[{ table: "wa_devices", filter: `user_id=eq.${user.id}` }]} />
      <PageHeader
        eyebrow="Workspace"
        title="Dashboard"
        description="Monitor your WhatsApp lines, connection health, and message activity in real time."
        actions={
          <>
            <Link
              href={filtersHrefFor(devices)}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
            >
              <Ban className="size-4" />
              Block Words
            </Link>
            {atLimit ? (
              <span className="text-sm text-muted-foreground">Device limit reached ({settings.maxDevicesPerUser})</span>
            ) : (
              <Link
                href="/devices/new"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Plus className="size-4" />
                Link Device
              </Link>
            )}
          </>
        }
      />
      <DashboardStatCards
        items={[
          {
            label: "Devices",
            value: `${devices.length} / ${settings.maxDevicesPerUser}`,
            hint: "Linked lines",
            href: "/devices",
            icon: Smartphone,
            tone: "blue",
          },
          {
            label: "Connected",
            value: connected,
            hint: connected === devices.length && devices.length > 0 ? "All lines online" : "Online now",
            href: "/devices",
            icon: Link2,
            tone: "green",
          },
        ]}
      />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(280px,0.85fr)]">
        <div className="grid gap-5">
          <DeviceFleet devices={devices} hrefBase="/devices" emptyActionHref={atLimit ? undefined : "/devices/new"} />
          <DashboardAnalytics />
        </div>
        <div className="grid h-fit gap-5">
          <OnboardingCard />
          <ManageFiltersCard devices={devices} />
          <AttentionPanel devices={devices} hrefBase="/devices" />
          <QuickActions devices={devices} />
          {admin ? <ActivityFeed compact /> : null}
        </div>
      </div>
    </>
  );
}
