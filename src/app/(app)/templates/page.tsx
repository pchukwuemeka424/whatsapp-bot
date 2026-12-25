import type { Metadata } from "next";
import { TemplatesHeroArt } from "@/components/templates-art";
import { TemplatesManager } from "@/components/templates-manager";
import { requirePageUser } from "@/lib/session";
import { listUserTemplates } from "@/models";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage() {
  const user = await requirePageUser();
  const items = await listUserTemplates(user.id);

  return (
    <>
      <div className="flex items-start justify-between gap-6">
        <div className="grid gap-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Library</div>
          <h1 className="font-heading text-[2rem] font-semibold tracking-tight">Templates</h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Save message text once and reuse it when sending or scheduling.
          </p>
        </div>
        <TemplatesHeroArt />
      </div>
      <TemplatesManager initialItems={items} />
    </>
  );
}
