import type { Metadata } from "next";
import { SettingsForm } from "@/components/admin/settings-form";
import { PageHeader } from "@/components/page-parts";
import { requirePageAdmin } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requirePageAdmin();
  const settings = await getSettings();
  return (
    <>
      <PageHeader eyebrow="Admin" title="Settings" description="System-wide limits, logging and default notices." />
      <SettingsForm initial={settings} />
    </>
  );
}
