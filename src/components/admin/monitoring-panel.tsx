"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Cpu, HardDrive, Timer, Wifi } from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState, StatCard } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRealtimeRefresh } from "@/hooks/use-realtime";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { formatBytes, formatDuration, timeAgo } from "@/lib/format";
import type { DeviceStatus } from "@/lib/types";

interface ActiveClient {
  sessionId: string;
  deviceId: string;
  name: string;
  status: DeviceStatus;
  phoneNumber: string | null;
  startedAt: string;
  reconnectAttempts: number;
}

interface Stats {
  runtime: {
    uptime: number;
    memory: { rss: number; heapUsed: number; heapTotal: number };
    nodeVersion: string;
    engineRunning: boolean;
    activeClients: ActiveClient[];
  };
}

export function MonitoringPanel() {
  const [stats, setStats] = useState<Stats | null>(null);

  const load = useCallback(() => {
    apiFetch<Stats>("/api/admin/stats")
      .then(setStats)
      .catch((error) => toast.error(errorMessage(error)));
  }, []);

  useEffect(() => {
    load();
    // Memory and uptime are process metrics with no table behind them, so they still poll.
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);
  useRealtimeRefresh([{ table: "wa_devices" }], load, { delayMs: 300 });

  async function cleanup() {
    try {
      const result = await apiFetch<{ removed: number }>("/api/admin/maintenance", { body: { action: "cleanup-sessions" } });
      toast.success(`Removed ${result.removed} orphaned session folder(s)`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  const runtime = stats?.runtime;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Uptime" value={runtime ? formatDuration(runtime.uptime) : "—"} hint={runtime?.nodeVersion} icon={Timer} />
        <StatCard
          label="Memory (RSS)"
          value={runtime ? formatBytes(runtime.memory.rss) : "—"}
          hint={runtime && `Heap ${formatBytes(runtime.memory.heapUsed)} / ${formatBytes(runtime.memory.heapTotal)}`}
          icon={HardDrive}
        />
        <StatCard label="Active sessions" value={runtime?.activeClients.length ?? "—"} icon={Wifi} />
        <StatCard
          label="WhatsApp engine"
          value={runtime ? (runtime.engineRunning ? "Running" : "Stopped") : "—"}
          hint={!runtime ? "Checking engine status" : runtime.engineRunning ? "Sessions can connect" : "Start the app with npm run dev"}
          icon={Cpu}
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Active sessions</CardTitle>
          <CardDescription>Browser sessions currently held in memory. Refreshes every 5 seconds.</CardDescription>
        </CardHeader>
        <CardContent>
          {!runtime || runtime.activeClients.length === 0 ? (
            <EmptyState>No active sessions.</EmptyState>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Started</TableHead>
                  <TableHead>Reconnects</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runtime.activeClients.map((c) => (
                  <TableRow key={c.sessionId}>
                    <TableCell>
                      <Link href={`/admin/devices/${c.deviceId}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={c.status} />
                    </TableCell>
                    <TableCell className="font-mono text-xs">{c.phoneNumber ? `+${c.phoneNumber}` : "—"}</TableCell>
                    <TableCell className="text-muted-foreground">{timeAgo(c.startedAt)}</TableCell>
                    <TableCell>{c.reconnectAttempts}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Maintenance</CardTitle>
          <CardDescription>Remove stored WhatsApp auth folders that no longer belong to any device.</CardDescription>
        </CardHeader>
        <CardContent>
          <ConfirmButton
            variant="outline"
            title="Clean up orphaned sessions?"
            description="Session folders for deleted devices will be removed from disk. Existing devices are not affected."
            confirmLabel="Clean up"
            onConfirm={cleanup}
          >
            Clean up sessions
          </ConfirmButton>
        </CardContent>
      </Card>
    </>
  );
}
