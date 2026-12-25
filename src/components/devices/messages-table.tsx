"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, RefreshCw } from "lucide-react";
import { FilterSelect } from "@/components/filter-select";
import { EmptyState, ExportButton, Pager, TableSkeleton } from "@/components/page-parts";
import { ActionBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiList } from "@/hooks/use-api-list";
import { useDebounced } from "@/hooks/use-debounced";
import { useRealtimeRefresh } from "@/hooks/use-realtime";
import { formatDate } from "@/lib/format";
import type { MessageLogDTO } from "@/lib/types";

export function MessagesTable({
  url,
  deviceId,
  showDevice = false,
}: {
  url: string;
  /** Limits live updates to one device; omit for the admin-wide log. */
  deviceId?: string;
  showDevice?: boolean;
}) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [direction, setDirection] = useState("");
  const [flag, setFlag] = useState("");
  const query = useDebounced(q, 300);
  const { data, loading, error, reload } = useApiList<MessageLogDTO>(url, { page, q: query, direction, flag });
  useRealtimeRefresh(
    [{ table: "wa_message_logs", event: "INSERT", filter: deviceId ? `device_id=eq.${deviceId}` : undefined }],
    reload,
    { enabled: page === 1 },
  );

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Search content or number..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
          <FilterSelect
            value={direction}
            onChange={(value) => {
              setDirection(value);
              setPage(1);
            }}
            placeholder="All directions"
            options={[
              { value: "in", label: "Incoming" },
              { value: "out", label: "Outgoing" },
            ]}
          />
          <FilterSelect
            value={flag}
            onChange={(value) => {
              setFlag(value);
              setPage(1);
            }}
            placeholder="All messages"
            options={[
              { value: "flagged", label: "Any filter" },
              { value: "blocked", label: "Blocked" },
              { value: "warned", label: "Warned" },
              { value: "filtered", label: "Censored" },
            ]}
          />
          <Button variant="outline" size="icon" onClick={reload} aria-label="Refresh">
            <RefreshCw className={loading ? "animate-spin" : undefined} />
          </Button>
          <ExportButton href={`/api/export?type=messages${deviceId ? `&deviceId=${deviceId}` : ""}`} />
        </div>
        {error ? (
          <EmptyState>{error}</EmptyState>
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No messages found">Try another search or wait for the device to log traffic.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" />
                {showDevice && <TableHead>Device</TableHead>}
                <TableHead>From</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    {m.direction === "in" ? (
                      <ArrowDownLeft className="size-4 text-sky-600" aria-label="Incoming" />
                    ) : (
                      <ArrowUpRight className="size-4 text-emerald-600" aria-label="Outgoing" />
                    )}
                  </TableCell>
                  {showDevice && <TableCell>{m.deviceName ?? "Deleted"}</TableCell>}
                  <TableCell className="font-mono text-xs">+{m.from}</TableCell>
                  <TableCell className="font-mono text-xs">+{m.to}</TableCell>
                  <TableCell className="max-w-md">
                    <div className="flex items-start gap-2">
                      {m.flag && <ActionBadge action={m.flag} />}
                      {m.type !== "text" && <span className="text-xs text-muted-foreground">[{m.type}]</span>}
                      <span className="line-clamp-2 whitespace-pre-wrap break-words">{m.content}</span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(m.createdAt)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {data && data.total > 0 && <Pager page={data.page} pages={data.pages} total={data.total} onChange={setPage} />}
      </CardContent>
    </Card>
  );
}
