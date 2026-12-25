"use client";

import Link from "next/link";
import { ArrowRight, MessageCircle, Phone, Smartphone } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { useDeviceLive } from "@/hooks/use-device-live";
import { timeAgo } from "@/lib/format";
import type { DeviceDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

function DeviceFleetRow({ device, href }: { device: DeviceDTO; href: string }) {
  const live = useDeviceLive(device);
  const connected = live.status === "connected";
  return (
    <Link
      href={href}
      className={cn(
        "mx-4 mb-3 grid gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-muted/50 sm:grid-cols-[minmax(0,1.3fr)_auto_minmax(0,1.1fr)_auto] sm:items-center",
        connected && "bg-emerald-500/10 hover:bg-emerald-500/15",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white">
          <MessageCircle className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate font-medium">{device.name}</p>
          <p className="truncate text-sm text-muted-foreground">{live.pushName ?? "Not linked yet"}</p>
        </div>
      </div>
      <StatusBadge status={live.status} />
      <div className="min-w-0 text-sm text-muted-foreground">
        <p className="flex items-center gap-1.5 truncate">
          <Phone className="size-3.5 shrink-0" />
          {live.phoneNumber ? `+${live.phoneNumber}` : "No number"}
        </p>
        <p className="mt-0.5 text-xs">Last seen {timeAgo(live.lastSeen)}</p>
      </div>
      <ArrowRight className="hidden size-4 text-muted-foreground sm:block" />
    </Link>
  );
}

export function DeviceFleet({
  devices,
  hrefBase,
  emptyActionHref,
}: {
  devices: DeviceDTO[];
  hrefBase: string;
  emptyActionHref?: string;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-start justify-between gap-4 px-5 py-4">
        <div className="flex items-start gap-2">
          <Smartphone className="mt-0.5 size-4 text-sky-600" />
          <div>
            <h2 className="text-base font-semibold">Linked Devices</h2>
            <p className="mt-1 text-sm text-muted-foreground">Open a line to manage filters, send messages, or review history.</p>
          </div>
        </div>
        <Link href={hrefBase} className="inline-flex items-center gap-1 text-sm font-medium text-sky-600 hover:underline">
          View all
          <ArrowRight className="size-3.5" />
        </Link>
      </div>
      {devices.length === 0 ? (
        <div className="px-5 pb-5">
          <ol className="grid gap-4 sm:grid-cols-3">
            {[
              { n: "01", title: "Name the line", text: "Give the device a label your team will recognise." },
              { n: "02", title: "Scan or pair", text: "Use WhatsApp Linked devices to scan the QR code or enter a pairing code." },
              { n: "03", title: "Confirm connected", text: "Keep the page open until the status reads Connected." },
            ].map((step) => (
              <li key={step.n} className="grid gap-1 rounded-xl bg-muted/50 p-3">
                <span className="text-xs font-medium tracking-[0.16em] text-sky-600">{step.n}</span>
                <span className="font-medium">{step.title}</span>
                <span className="text-sm leading-6 text-muted-foreground">{step.text}</span>
              </li>
            ))}
          </ol>
          {emptyActionHref ? (
            <Link href={emptyActionHref} className={`${buttonVariants()} mt-5 rounded-full`}>
              Link your first device
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="pb-1">{devices.map((device) => <DeviceFleetRow key={device.id} device={device} href={`${hrefBase}/${device.id}`} />)}</div>
      )}
    </section>
  );
}
