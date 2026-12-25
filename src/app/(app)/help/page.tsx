import type { Metadata } from "next";
import { HelpContent } from "@/components/help-content";
import { PageHeader } from "@/components/page-parts";
import { requirePageUser } from "@/lib/session";
import { isAdminRole } from "@/models";

export const metadata: Metadata = { title: "Help" };

export default async function HelpPage() {
  const user = await requirePageUser();
  return (
    <>
      <PageHeader eyebrow="Guide" title="Help" description="How linking, filters, sending and alerts work in this console." />
      <HelpContent admin={isAdminRole(user.role)} />
    </>
  );
}
