import type { Metadata } from "next";
import { Suspense } from "react";
import { DeviceDetail } from "@/components/devices/device-detail";
import { PageSkeleton } from "@/components/page-parts";
import { loadDeviceForPage } from "@/lib/device-access";
import { requirePageUser } from "@/lib/session";

export const metadata: Metadata = { title: "Device" };

export default async function DevicePage({ params }: PageProps<"/devices/[id]">) {
  const user = await requirePageUser();
  const device = await loadDeviceForPage(user, (await params).id);
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DeviceDetail device={device} backHref="/devices" />
    </Suspense>
  );
}
