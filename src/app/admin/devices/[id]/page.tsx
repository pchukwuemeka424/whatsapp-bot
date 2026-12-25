import type { Metadata } from "next";
import { Suspense } from "react";
import { DeviceDetail } from "@/components/devices/device-detail";
import { PageSkeleton } from "@/components/page-parts";
import { loadDeviceForPage } from "@/lib/device-access";
import { requirePageAdmin } from "@/lib/session";
import { getUserById } from "@/models";

export const metadata: Metadata = { title: "Device" };

export default async function AdminDevicePage({ params }: PageProps<"/admin/devices/[id]">) {
  const admin = await requirePageAdmin();
  const device = await loadDeviceForPage(admin, (await params).id);
  const owner = await getUserById(device.userId);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DeviceDetail
        device={device}
        backHref="/admin/devices"
        ownerLabel={owner ? `@${owner.username}` : "deleted user"}
      />
    </Suspense>
  );
}
