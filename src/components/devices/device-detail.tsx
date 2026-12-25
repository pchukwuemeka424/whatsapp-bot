"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, type ComponentType } from "react";
import {
  AlertTriangle,
  Ban,
  CalendarClock,
  Clock,
  Filter,
  Home,
  Info,
  Layers,
  LogOut,
  MessageSquare,
  Phone,
  Play,
  Power,
  RotateCw,
  Send,
  Settings,
  Shield,
  SlidersHorizontal,
  Trash2,
  UserRound,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { BackLink } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDeviceLive } from "@/hooks/use-device-live";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { timeAgo } from "@/lib/format";
import type { DeviceDTO, DeviceLiveState, DeviceStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BlockedWordsManager } from "./blocked-words-manager";
import { BlocklistTab } from "./blocklist-tab";
import { MessagesTable } from "./messages-table";
import { OverviewTab, SettingsCard } from "./overview-tab";
import { SendMessageTab } from "./send-message-tab";
import { WarningsPanel } from "./warnings-panel";

type ControlAction = "connect" | "restart" | "disconnect" | "logout";

const TABS = ["overview", "blocklist", "words", "send", "messages", "warnings", "settings"] as const;

const TAB_ITEMS: { value: (typeof TABS)[number]; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { value: "overview", label: "Overview", icon: Home },
  { value: "blocklist", label: "Blocklist", icon: Ban },
  { value: "words", label: "Blocked Words", icon: Shield },
  { value: "send", label: "Send Message", icon: Send },
  { value: "messages", label: "Messages", icon: MessageSquare },
  { value: "warnings", label: "Warnings", icon: AlertTriangle },
  { value: "settings", label: "Settings", icon: Settings },
];

const STATUS_LABEL: Record<DeviceStatus, string> = {
  connected: "Connected",
  pending: "Waiting",
  initializing: "Starting",
  disconnected: "Offline",
  error: "Error",
};

function WhatsAppGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12.04 2C6.58 2 2.15 6.4 2.15 11.83c0 1.96.52 3.86 1.5 5.54L2 22l4.78-1.55a10 10 0 0 0 5.26 1.46h.01c5.46 0 9.89-4.4 9.89-9.83C21.94 6.4 17.5 2 12.04 2Zm5.76 13.99c-.24.68-1.4 1.25-1.94 1.33-.5.07-1.13.1-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.26-4.79-4.2-4.93-4.39-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.08.99-2.37.26-.28.57-.35.76-.35h.55c.17 0 .41-.07.64.49.24.58.81 2 .88 2.14.07.14.12.31.02.5-.1.19-.14.31-.28.48-.14.16-.3.37-.42.5-.14.14-.28.29-.12.56.16.28.71 1.17 1.53 1.9 1.05.93 1.94 1.22 2.22 1.36.28.14.44.12.6-.07.16-.19.7-.81.88-1.09.19-.28.37-.23.64-.14.26.1 1.67.79 1.96.93.28.14.47.21.54.33.07.12.07.68-.17 1.36Z" />
    </svg>
  );
}

function formatPhone(phone: string | null) {
  if (!phone) return "Not linked";
  return phone.startsWith("+") ? phone : `+${phone}`;
}

function lastActiveLabel(value: string | null | undefined, status: DeviceStatus) {
  if (status === "connected" && value) {
    const age = Date.now() - new Date(value).getTime();
    if (age < 90_000) return "Just now";
  }
  if (status === "connected" && !value) return "Just now";
  return timeAgo(value);
}

const PANEL = "rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]";

export function DeviceDetail({
  device,
  backHref,
  ownerLabel,
}: {
  device: DeviceDTO;
  backHref: string;
  ownerLabel?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requested = searchParams.get("tab") ?? "overview";
  const tab = TABS.includes(requested as (typeof TABS)[number]) ? requested : "overview";
  const live = useDeviceLive(device);
  const [busy, setBusy] = useState<ControlAction | null>(null);
  const base = `/api/devices/${device.id}`;

  function setTab(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  async function control(action: ControlAction) {
    setBusy(action);
    try {
      await apiFetch(`${base}/control`, { body: { action } });
      toast.success(
        {
          connect: "Starting device...",
          restart: "Restarting device...",
          disconnect: "Device disconnected",
          logout: "Device unlinked from WhatsApp",
        }[action],
      );
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    try {
      await apiFetch(base, { method: "DELETE" });
      toast.success("Device deleted");
      router.push(backHref);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  const running = live.status === "connected" || live.status === "pending" || live.status === "initializing";
  const headerBtn = "h-9 rounded-full px-3.5";

  return (
    <>
      <div className="flex flex-col gap-4">
        <BackLink href={backHref}>Back to Devices</BackLink>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white shadow-sm">
              <WhatsAppGlyph className="size-6" />
            </span>
            <div className="grid min-w-0 gap-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-heading text-[1.75rem] leading-none font-semibold tracking-tight">{device.name}</h1>
                <StatusBadge status={live.status} />
              </div>
              <p className="text-sm text-muted-foreground">
                {formatPhone(live.phoneNumber)}
                {live.pushName && ` · ${live.pushName}`}
                {ownerLabel && ` · Owner: ${ownerLabel}`}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {running ? (
              <>
                <Button variant="outline" className={headerBtn} disabled={busy !== null} onClick={() => control("restart")}>
                  <RotateCw />
                  {live.status === "connected" ? "Restart" : "Refresh QR"}
                </Button>
                <Button variant="outline" className={headerBtn} disabled={busy !== null} onClick={() => control("disconnect")}>
                  <Power />
                  Disconnect
                </Button>
              </>
            ) : (
              <Button className={headerBtn} disabled={busy !== null} onClick={() => control("connect")}>
                <Play />
                Connect
              </Button>
            )}
            {live.phoneNumber && (
              <ConfirmButton
                variant="outline"
                className={headerBtn}
                title="Unlink this device?"
                description="This logs the session out of WhatsApp. You will need to scan a new QR code to link it again."
                confirmLabel="Unlink"
                onConfirm={() => control("logout")}
              >
                <LogOut />
                Unlink
              </ConfirmButton>
            )}
            <ConfirmButton
              variant="outline"
              className={cn(headerBtn, "border-destructive/25 text-destructive hover:bg-destructive/10 hover:text-destructive")}
              title="Delete this device?"
              description="The device, its blocklist, blocked words, warnings and message logs will be permanently deleted."
              confirmLabel="Delete device"
              onConfirm={remove}
            >
              <Trash2 />
              Delete
            </ConfirmButton>
          </div>
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="gap-5">
        <TabsList className="order-1 flex !h-auto min-h-10 w-full flex-wrap justify-start gap-2 overflow-visible rounded-none bg-transparent p-0">
          {TAB_ITEMS.map(({ value, label, icon: Icon }) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-10 flex-none rounded-full border border-border/80 bg-card px-3 text-muted-foreground shadow-none data-active:border-primary data-active:bg-primary data-active:text-primary-foreground data-active:shadow-none"
            >
              <Icon className="size-3.5" />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>

        <div className={cn(tab === "words" && "max-lg:order-3")}>
          <DeviceSummary device={device} live={live} onTab={setTab} templatesHref="/templates" schedulesHref="/schedules" />
        </div>

        <TabsContent value="overview">
          <OverviewTab device={device} live={live} onConnect={() => control("connect")} busy={busy !== null} />
        </TabsContent>
        <TabsContent value="blocklist">
          <BlocklistTab deviceId={device.id} />
        </TabsContent>
        <TabsContent value="words" className="max-lg:order-2">
          <BlockedWordsManager
            listUrl={`${base}/blocked-words`}
            itemBaseUrl={`${base}/blocked-words`}
            testUrl={`${base}/blocked-words/test`}
            showGlobal
            appearance="device"
          />
        </TabsContent>
        <TabsContent value="send">
          <SendMessageTab deviceId={device.id} connected={live.status === "connected"} />
        </TabsContent>
        <TabsContent value="messages">
          <MessagesTable url={`${base}/messages`} deviceId={device.id} />
        </TabsContent>
        <TabsContent value="warnings">
          <WarningsPanel deviceId={device.id} />
        </TabsContent>
        <TabsContent value="settings">
          <SettingsCard device={device} />
        </TabsContent>
      </Tabs>
    </>
  );
}

function DeviceSummary({
  device,
  live,
  onTab,
  templatesHref,
  schedulesHref,
}: {
  device: DeviceDTO;
  live: DeviceLiveState;
  onTab: (tab: string) => void;
  templatesHref: string;
  schedulesHref: string;
}) {
  const connected = live.status === "connected";
  const metrics = [
    {
      icon: null,
      value: (
        <span className={cn("flex flex-col items-center gap-1", connected ? "text-emerald-600" : "text-muted-foreground")}>
          <span className={cn("size-2.5 rounded-full", connected ? "bg-emerald-500" : "bg-muted-foreground/50")} />
          {STATUS_LABEL[live.status] ?? live.status}
        </span>
      ),
      label: "Status",
    },
    { icon: Phone, value: formatPhone(live.phoneNumber), label: "Phone Number" },
    { icon: UserRound, value: live.pushName || device.name, label: "Label" },
    {
      icon: Clock,
      value: <span suppressHydrationWarning>{lastActiveLabel(live.lastSeen, live.status)}</span>,
      label: "Last Active",
    },
  ];

  const actions = [
    { label: "Send Message", icon: Send, onClick: () => onTab("send") },
    { label: "Create Template", icon: Layers, href: templatesHref },
    { label: "Set Schedule", icon: CalendarClock, href: schedulesHref },
    { label: "Manage Rules", icon: Filter, onClick: () => onTab("words") },
    { label: "Device Settings", icon: SlidersHorizontal, onClick: () => onTab("settings") },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <section className={PANEL}>
        <div className="flex items-start gap-2 px-5 pt-4 pb-3">
          <Info className="mt-0.5 size-4 text-sky-600" />
          <div>
            <h2 className="text-base font-semibold">Device Overview</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Key information and status of this WhatsApp line.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-y divide-border/70 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {metrics.map((metric) => {
            const Icon = metric.icon;
            return (
              <div key={metric.label} className="flex flex-col items-center gap-1.5 px-3 py-4 text-center">
                {Icon ? <Icon className="size-4 text-primary" /> : null}
                <div className="text-sm font-semibold">{metric.value}</div>
                <p className="text-xs text-muted-foreground">{metric.label}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className={PANEL}>
        <div className="flex items-start gap-2 px-5 pt-4 pb-3">
          <Zap className="mt-0.5 size-4 text-sky-600" />
          <div>
            <h2 className="text-base font-semibold">Quick Actions</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Common tasks for this device.</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 px-4 pb-4 sm:grid-cols-5">
          {actions.map((action) => {
            const Icon = action.icon;
            const className =
              "flex min-h-[84px] flex-col items-center justify-center gap-2 rounded-xl border border-border/70 px-2 py-3 text-center transition-colors hover:bg-muted/50";
            const inner = (
              <>
                <Icon className="size-4 text-primary" />
                <span className="text-xs font-medium leading-tight">{action.label}</span>
              </>
            );
            return action.href ? (
              <Link key={action.label} href={action.href} className={className}>
                {inner}
              </Link>
            ) : (
              <button key={action.label} type="button" className={className} onClick={action.onClick}>
                {inner}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
