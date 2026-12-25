"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  ChevronRight,
  Filter,
  Layers,
  Phone,
  Smartphone,
  Zap,
} from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDeviceLive } from "@/hooks/use-device-live";
import { timeAgo } from "@/lib/format";
import type { DeviceDTO, DeviceLiveState, DeviceStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const FILTERS: { value: string; label: string }[] = [
  { value: "all", label: "All Devices" },
  { value: "connected", label: "Connected" },
  { value: "pending", label: "Waiting for scan" },
  { value: "initializing", label: "Starting" },
  { value: "disconnected", label: "Disconnected" },
  { value: "error", label: "Error" },
];

function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.96.52 3.86 1.5 5.54L2 22l4.78-1.55a10 10 0 0 0 5.26 1.46h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2Zm5.76 13.99c-.24.68-1.4 1.25-1.94 1.33-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.79-4.2-4.93-4.39-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.08.99-2.37.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.58.81 2 .88 2.14.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.16-.3.37-.42.5-.14.14-.28.29-.12.56.16.28.71 1.17 1.53 1.9 1.05.93 1.94 1.22 2.22 1.36.28.14.44.12.6-.07.16-.19.7-.81.88-1.09.19-.28.37-.23.64-.14.26.1 1.67.79 1.96.93.28.14.47.21.54.33.07.12.07.68-.17 1.36Z" />
    </svg>
  );
}

function formatPhone(phone: string | null) {
  if (!phone) return "No number";
  return phone.startsWith("+") ? phone : `+${phone}`;
}

function DeviceListRow({
  device,
  href,
  onLive,
}: {
  device: DeviceDTO;
  href: string;
  onLive: (id: string, live: DeviceLiveState) => void;
}) {
  const live = useDeviceLive(device);
  const connected = live.status === "connected";

  useEffect(() => {
    onLive(device.id, live);
  }, [device.id, live, onLive]);

  return (
    <Link
      href={href}
      className={cn(
        "grid gap-3 rounded-2xl px-3 py-3 transition-colors hover:bg-muted/50 sm:grid-cols-[minmax(0,1.2fr)_auto_minmax(0,1fr)_auto] sm:items-center",
        connected && "bg-emerald-500/10 hover:bg-emerald-500/15",
      )}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white">
          <WhatsAppGlyph className="size-5" />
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
          {formatPhone(live.phoneNumber)}
        </p>
        <p className="mt-0.5 text-xs">Last seen {timeAgo(live.lastSeen)}</p>
      </div>
      <ArrowRight className={cn("hidden size-4 sm:block", connected ? "text-sky-600" : "text-muted-foreground")} />
    </Link>
  );
}

function DevicesQuickActions({ filtersHref }: { filtersHref: string }) {
  const actions = [
    {
      href: "/devices/new",
      title: "Link a new device",
      description: "Add another WhatsApp line",
      icon: Smartphone,
      iconClass: "bg-sky-500/10 text-sky-600",
    },
    {
      href: filtersHref,
      title: "Manage filters",
      description: "Set rules to handle messages",
      icon: Filter,
      iconClass: "bg-violet-500/10 text-violet-600",
    },
    {
      href: "/activity",
      title: "View activity",
      description: "See recent message and event logs",
      icon: Activity,
      iconClass: "bg-indigo-500/10 text-indigo-600",
    },
    {
      href: "/templates",
      title: "Message templates",
      description: "Create and edit reusable templates",
      icon: Layers,
      iconClass: "bg-sky-500/10 text-sky-600",
    },
  ];

  return (
    <section className="h-fit overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-start gap-2 px-5 py-4">
        <Zap className="mt-0.5 size-4 text-sky-600" />
        <div>
          <h2 className="text-base font-semibold">Quick Actions</h2>
          <p className="mt-1 text-sm text-muted-foreground">Common tasks for your WhatsApp lines.</p>
        </div>
      </div>
      <div className="grid gap-2 px-4 pb-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.title}
              href={action.href}
              className="flex items-center gap-3 rounded-xl border border-border/70 px-3 py-3 transition-colors hover:bg-muted/50"
            >
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${action.iconClass}`}>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{action.title}</span>
                <span className="block text-xs text-muted-foreground">{action.description}</span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function DevicesWorkspace({
  devices,
  atLimit,
  maxDevices,
}: {
  devices: DeviceDTO[];
  atLimit: boolean;
  maxDevices: number;
}) {
  const [filter, setFilter] = useState("all");
  const [liveById, setLiveById] = useState<Record<string, DeviceLiveState>>({});

  const onLive = useCallback((id: string, live: DeviceLiveState) => {
    setLiveById((current) => {
      const prev = current[id];
      if (
        prev &&
        prev.status === live.status &&
        prev.pushName === live.pushName &&
        prev.phoneNumber === live.phoneNumber &&
        prev.lastSeen === live.lastSeen
      ) {
        return current;
      }
      return { ...current, [id]: live };
    });
  }, []);

  const visible = useMemo(() => {
    if (filter === "all") return devices;
    return devices.filter((device) => (liveById[device.id]?.status ?? device.status) === (filter as DeviceStatus));
  }, [devices, filter, liveById]);

  const filterDevice =
    devices.find((device) => (liveById[device.id]?.status ?? device.status) === "connected") ?? devices[0];
  const filtersHref = filterDevice ? `/devices/${filterDevice.id}?tab=words` : "/devices/new";
  const filterLabel = FILTERS.find((item) => item.value === filter)?.label ?? "All Devices";

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(280px,0.85fr)]">
      <section className="flex min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white">
              <WhatsAppGlyph className="size-4" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Linked Devices ({devices.length})</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Manage your connected WhatsApp lines, filters and history.
              </p>
            </div>
          </div>
          <Select value={filter} onValueChange={(next) => setFilter(String(next ?? "all"))}>
            <SelectTrigger
              aria-label="Filter devices"
              className="h-9 rounded-full border-border/80 bg-background px-3"
            >
              <Filter className="size-3.5 text-muted-foreground" />
              <SelectValue>{filterLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end" alignItemWithTrigger={false}>
              {FILTERS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {devices.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-5 pb-10 text-center">
            <p className="text-base font-medium">Nothing linked yet</p>
            <p className="max-w-md text-sm leading-6 text-muted-foreground">
              Each device is a WhatsApp session with its own blocklist, filters and logs.
            </p>
            {atLimit ? (
              <p className="text-sm text-muted-foreground">Device limit reached ({maxDevices})</p>
            ) : (
              <Link href="/devices/new" className={`${buttonVariants()} rounded-full px-4`}>
                Link a device
              </Link>
            )}
          </div>
        ) : (
          <>
            {visible.length === 0 ? (
              <div className="flex flex-1 items-center justify-center px-5 pb-10 text-sm text-muted-foreground">
                No devices match this filter.
              </div>
            ) : null}
            <div className={cn("grid gap-2 px-3 pb-4", visible.length === 0 && "hidden")}>
              {devices.map((device) => {
                const status = liveById[device.id]?.status ?? device.status;
                const match = filter === "all" || status === filter;
                return (
                  <div key={device.id} className={cn(!match && "hidden")}>
                    <DeviceListRow device={device} href={`/devices/${device.id}`} onLive={onLive} />
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      <DevicesQuickActions filtersHref={filtersHref} />
    </div>
  );
}
