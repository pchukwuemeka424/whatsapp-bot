import type { Metadata } from "next";
import { DevicesTable } from "@/components/admin/devices-table";
import { PageHeader } from "@/components/page-parts";
import { requirePageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Devices" };

export default async function AdminDevicesPage({ searchParams }: PageProps<"/admin/devices">) {
  await requirePageAdmin();
  const { status } = await searchParams;
  return (
    <>
      <PageHeader eyebrow="Admin" title="Devices" description="Every linked device across all users." />
      <DevicesTable initialStatus={typeof status === "string" ? status : ""} />
    </>
  );
}
