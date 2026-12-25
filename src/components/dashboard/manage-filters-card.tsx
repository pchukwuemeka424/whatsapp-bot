import Link from "next/link";
import { Filter } from "lucide-react";
import type { DeviceDTO } from "@/lib/types";

const ACTIONS = [
  { label: "Block", text: "Stop the message and send the sender a notice." },
  { label: "Warn", text: "Allow the message, then warn the sender." },
  { label: "Replace", text: "Keep the message, but censor the stored copy." },
];

export function filtersHrefFor(devices: DeviceDTO[]) {
  const device = devices.find((item) => item.status === "connected") ?? devices[0];
  return device ? `/devices/${device.id}?tab=words` : "/devices/new";
}

export function ManageFiltersCard({ devices }: { devices: DeviceDTO[] }) {
  const href = filtersHrefFor(devices);
  const hasDevice = devices.length > 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-start gap-2 px-5 py-4">
        <Filter className="mt-0.5 size-4 text-violet-600" />
        <div>
          <h2 className="text-base font-semibold">Manage filters</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Filters watch incoming WhatsApp messages for words or phrases you choose, then apply a rule on that device.
          </p>
        </div>
      </div>
      <ul className="grid gap-2 px-5 pb-4">
        {ACTIONS.map((action) => (
          <li key={action.label} className="rounded-xl bg-muted/50 px-3 py-2.5">
            <p className="text-sm font-medium">{action.label}</p>
            <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{action.text}</p>
          </li>
        ))}
      </ul>
      <div className="border-t border-border/70 px-5 py-4">
        <p className="mb-3 text-xs leading-5 text-muted-foreground">
          {hasDevice
            ? "Open a device’s blocked words tab to add, test, or remove rules. Admin global rules apply on every line."
            : "Link a WhatsApp device first. Each line keeps its own filter rules."}
        </p>
        <Link
          href={href}
          className="inline-flex h-10 items-center justify-center rounded-full bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          {hasDevice ? "Manage filters" : "Link a device to add filters"}
        </Link>
      </div>
    </section>
  );
}
