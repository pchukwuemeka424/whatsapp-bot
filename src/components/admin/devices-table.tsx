"use client";

import Link from "next/link";
import { useState } from "react";
import { Power, RefreshCw, RotateCw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { FilterSelect } from "@/components/filter-select";
import { EmptyState, ExportButton, Pager, TableSkeleton } from "@/components/page-parts";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiList } from "@/hooks/use-api-list";
import { useDebounced } from "@/hooks/use-debounced";
import { useRealtime } from "@/hooks/use-realtime";
import { camelize } from "@/lib/case";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { timeAgo } from "@/lib/format";
import type { DeviceDTO } from "@/lib/types";

type Row = DeviceDTO & { ownerUsername: string; ownerFullName: string };
type LiveFields = Pick<DeviceDTO, "status" | "phoneNumber" | "lastSeen">;

export function DevicesTable({ initialStatus = "" }: { initialStatus?: string }) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const query = useDebounced(q, 300);
  const { data, error, loading, reload } = useApiList<Row>("/api/admin/devices", { page, q: query, status });
  const [live, setLive] = useState<Record<string, LiveFields>>({});

  useRealtime([{ table: "wa_devices" }], (change) => {
    if (change.eventType === "UPDATE") {
      const device = camelize<DeviceDTO>(change.new);
      setLive((prev) => ({
        ...prev,
        [device.id]: { status: device.status, phoneNumber: device.phoneNumber, lastSeen: device.lastSeen },
      }));
    } else {
      reload();
    }
  });

  async function control(id: string, action: "restart" | "disconnect" | "connect") {
    try {
      await apiFetch(`/api/devices/${id}/control`, { body: { action } });
      toast.success(`Device ${action} requested`);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`/api/devices/${id}`, { method: "DELETE" });
      toast.success("Device deleted");
      reload();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Search name, number or owner..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
          <FilterSelect
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            placeholder="Any status"
            options={[
              { value: "connected", label: "Connected" },
              { value: "pending", label: "Waiting for scan" },
              { value: "initializing", label: "Starting" },
              { value: "disconnected", label: "Disconnected" },
              { value: "error", label: "Error" },
            ]}
          />
          <ExportButton href="/api/export?type=devices" />
          <Button variant="outline" size="icon" onClick={reload} aria-label="Refresh">
            <RefreshCw className={loading ? "animate-spin" : undefined} />
          </Button>
        </div>
        {error ? (
          <EmptyState>{error}</EmptyState>
        ) : loading && !data ? (
          <TableSkeleton cols={5} />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No devices found">Try another search or status filter.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Device</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last seen</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.map((device) => {
                const current = { ...device, ...live[device.id] };
                const status = current.status;
                const running = status === "connected" || status === "pending" || status === "initializing";
                return (
                  <TableRow key={device.id}>
                    <TableCell>
                      <Link href={`/admin/devices/${device.id}`} className="grid hover:underline">
                        <span className="font-medium">{device.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {current.phoneNumber ? `+${current.phoneNumber}` : "Not linked"}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/admin/users/${device.userId}`} className="hover:underline">
                        @{device.ownerUsername}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">{timeAgo(current.lastSeen)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => control(device.id, running ? "restart" : "connect")}
                        aria-label={running ? "Restart" : "Connect"}
                      >
                        <RotateCw />
                      </Button>
                      {running && (
                        <Button variant="ghost" size="icon-sm" onClick={() => control(device.id, "disconnect")} aria-label="Disconnect">
                          <Power />
                        </Button>
                      )}
                      <ConfirmButton
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Delete device"
                        title={`Delete ${device.name}?`}
                        description="The device and all its data will be permanently deleted. The owner will need to link it again."
                        confirmLabel="Delete"
                        onConfirm={() => remove(device.id)}
                      >
                        <Trash2 />
                      </ConfirmButton>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        {data && data.total > 0 && <Pager page={data.page} pages={data.pages} total={data.total} onChange={setPage} />}
      </CardContent>
    </Card>
  );
}
