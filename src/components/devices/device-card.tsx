"use client";

import Link from "next/link";
import { Phone, Smartphone } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDeviceLive } from "@/hooks/use-device-live";
import { timeAgo } from "@/lib/format";
import type { DeviceDTO } from "@/lib/types";

export function DeviceCard({ device, href }: { device: DeviceDTO; href: string }) {
  const live = useDeviceLive(device);
  return (
    <Link
      href={href}
      className="rounded-xl transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="h-full">
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Smartphone className="size-4" />
            </span>
            <div className="grid">
              <CardTitle className="text-base">{device.name}</CardTitle>
              <span className="text-xs text-muted-foreground">{live.pushName ?? "Not linked yet"}</span>
            </div>
          </div>
          <StatusBadge status={live.status} />
        </CardHeader>
        <CardContent className="grid gap-1.5 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <Phone className="size-3.5" />
            {live.phoneNumber ? `+${live.phoneNumber}` : "No number"}
          </span>
          <span>Last seen {timeAgo(live.lastSeen)}</span>
        </CardContent>
      </Card>
    </Link>
  );
}
