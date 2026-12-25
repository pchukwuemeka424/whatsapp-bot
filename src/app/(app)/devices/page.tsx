import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { DevicesWorkspace } from "@/components/devices/devices-workspace";
import { LiveRefresh } from "@/components/live-refresh";
import { PageHeader } from "@/components/page-parts";
import { requirePageUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { isAdminRole, listUserDevices } from "@/models";

export const metadata: Metadata = { title: "Devices" };

export default async function DevicesPage() {
  const user = await requirePageUser();
  const [devices, settings] = await Promise.all([listUserDevices(user.id), getSettings()]);
  const atLimit = devices.length >= settings.maxDevicesPerUser && !isAdminRole(user.role);

  return (
    <>
      <LiveRefresh subscriptions={[{ table: "wa_devices", filter: `user_id=eq.${user.id}` }]} />
      <PageHeader
        eyebrow="Devices"
        title="Your WhatsApp lines"
        description="Open a device to link it, manage filters, send messages or review history."
        actions={
          atLimit ? (
            <span className="text-sm text-muted-foreground">Limit reached ({settings.maxDevicesPerUser})</span>
          ) : (
            <Link
              href="/devices/new"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <Plus className="size-4" />
              Link device
            </Link>
          )
        }
      />
      <DevicesWorkspace devices={devices} atLimit={atLimit} maxDevices={settings.maxDevicesPerUser} />
    </>
  );
}
