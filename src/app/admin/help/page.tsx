import type { Metadata } from "next";
import { HelpContent } from "@/components/help-content";
import { PageHeader } from "@/components/page-parts";
import { requirePageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Help" };

export default async function AdminHelpPage() {
  await requirePageAdmin();
  return (
    <>
      <PageHeader eyebrow="Guide" title="Help" description="Operator notes for the user console and admin tools." />
      <HelpContent admin />
    </>
  );
}
