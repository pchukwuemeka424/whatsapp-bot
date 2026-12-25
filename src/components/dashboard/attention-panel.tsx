import Link from "next/link";
import { AlertTriangle, Check } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import type { DeviceDTO } from "@/lib/types";

export function AttentionPanel({ devices, hrefBase }: { devices: DeviceDTO[]; hrefBase: string }) {
  const attention = devices.filter((device) => device.status !== "connected");

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-start gap-2 px-5 py-4">
        <AlertTriangle className="mt-0.5 size-4 text-amber-500" />
        <div>
          <h2 className="text-base font-semibold">Needs Attention</h2>
          <p className="mt-1 text-sm text-muted-foreground">Lines that are offline, waiting, or in error.</p>
        </div>
      </div>
      {devices.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-muted-foreground">Link a device to start monitoring connection health.</p>
      ) : attention.length === 0 ? (
        <div className="mx-5 mb-5 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-2.5 text-sm text-emerald-700 dark:text-emerald-400">
          <Check className="size-4" />
          All linked devices are online.
        </div>
      ) : (
        <ul className="grid gap-1 px-3 pb-3">
          {attention.map((device) => (
            <li key={device.id}>
              <Link
                href={`${hrefBase}/${device.id}`}
                className="flex items-center justify-between gap-3 rounded-xl px-2 py-2.5 hover:bg-muted/50"
              >
                <span className="truncate font-medium">{device.name}</span>
                <StatusBadge status={device.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
