"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { TrendChart } from "@/components/charts";
import { FilterSelect } from "@/components/filter-select";
import { EmptyState, ExportButton, Pager, StatCard, TableSkeleton } from "@/components/page-parts";
import { ActionBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiList } from "@/hooks/use-api-list";
import { useDebounced } from "@/hooks/use-debounced";
import { useRealtimeRefresh } from "@/hooks/use-realtime";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { formatDate, timeAgo } from "@/lib/format";
import type { WarningDTO } from "@/lib/types";

interface WarningStats {
  days: number;
  byAction: Record<string, number>;
  daily: { date: string; count: number }[];
  frequentViolators: { phoneNumber: string; count: number; lastViolation: string; words: string[] }[];
}

export function WarningsTable({
  url,
  deviceId,
  showDevice = false,
  phone,
  onPhoneChange,
}: {
  url: string;
  /** Limits live updates to one device; omit for the admin-wide log. */
  deviceId?: string;
  showDevice?: boolean;
  phone?: string;
  onPhoneChange?: (phone: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [action, setAction] = useState("");
  const query = useDebounced(q, 300);
  const { data, loading, error, reload } = useApiList<WarningDTO>(url, { page, q: query, action, phone });
  useRealtimeRefresh(
    [{ table: "wa_warnings", event: "INSERT", filter: deviceId ? `device_id=eq.${deviceId}` : undefined }],
    reload,
    { enabled: page === 1 },
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Filter events</CardTitle>
        {phone && (
          <CardDescription>
            Showing history for +{phone}.{" "}
            <button className="text-primary underline-offset-4 hover:underline" onClick={() => onPhoneChange?.("")}>
              Show all
            </button>
          </CardDescription>
        )}
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Search word, number or message..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
          <FilterSelect
            value={action}
            onChange={(value) => {
              setAction(value);
              setPage(1);
            }}
            placeholder="All actions"
            options={[
              { value: "block", label: "Blocked" },
              { value: "warn", label: "Warned" },
              { value: "replace", label: "Censored" },
            ]}
          />
          <ExportButton href={`/api/export?type=warnings${deviceId ? `&deviceId=${deviceId}` : ""}`} />
          <Button variant="outline" size="icon" onClick={reload} aria-label="Refresh">
            <RefreshCw className={loading ? "animate-spin" : undefined} />
          </Button>
        </div>
        {error ? (
          <EmptyState>{error}</EmptyState>
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No filter events">Flagged words will appear here when a rule matches.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {showDevice && <TableHead>Device</TableHead>}
                <TableHead>Sender</TableHead>
                <TableHead>Word</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Message</TableHead>
                <TableHead>Notified</TableHead>
                <TableHead>Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.map((w) => (
                <TableRow key={w.id}>
                  {showDevice && <TableCell>{w.deviceName ?? "Deleted"}</TableCell>}
                  <TableCell className="font-mono text-xs">
                    {onPhoneChange ? (
                      <button className="hover:underline" onClick={() => onPhoneChange(w.phoneNumber)}>
                        +{w.phoneNumber}
                      </button>
                    ) : (
                      `+${w.phoneNumber}`
                    )}
                  </TableCell>
                  <TableCell className="font-medium">{w.word}</TableCell>
                  <TableCell>
                    <ActionBadge action={w.action} />
                  </TableCell>
                  <TableCell className="max-w-sm">
                    <span className="line-clamp-2 break-words">{w.originalMessage}</span>
                  </TableCell>
                  <TableCell>{w.notified ? "Yes" : "No"}</TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(w.createdAt)}</TableCell>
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

export function WarningsPanel({ deviceId }: { deviceId: string }) {
  const url = `/api/devices/${deviceId}/warnings`;
  const [stats, setStats] = useState<WarningStats | null>(null);
  const [phone, setPhone] = useState("");

  const loadStats = useCallback(() => {
    apiFetch<WarningStats>(`${url}?stats=1&days=30`)
      .then(setStats)
      .catch((error) => toast.error(errorMessage(error)));
  }, [url]);

  useEffect(loadStats, [loadStats]);
  useRealtimeRefresh([{ table: "wa_warnings", event: "INSERT", filter: `device_id=eq.${deviceId}` }], loadStats);

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Blocked (30d)" value={stats?.byAction.block ?? 0} />
        <StatCard label="Warned (30d)" value={stats?.byAction.warn ?? 0} />
        <StatCard label="Censored (30d)" value={stats?.byAction.replace ?? 0} />
      </div>
      <TrendChart
        title="Filter events"
        description="Daily matches over the last 30 days."
        loading={!stats}
        data={(stats?.daily ?? []).map((row) => ({ date: row.date.slice(5), count: row.count }))}
        series={[{ key: "count", label: "Events" }]}
      />
      {stats && stats.frequentViolators.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Frequent violators</CardTitle>
            <CardDescription>Senders with more than one filter event. Click a number to see their history.</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Number</TableHead>
                  <TableHead>Events</TableHead>
                  <TableHead>Words</TableHead>
                  <TableHead>Last</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stats.frequentViolators.map((v) => (
                  <TableRow key={v.phoneNumber}>
                    <TableCell className="font-mono text-xs">
                      <button className="hover:underline" onClick={() => setPhone(v.phoneNumber)}>
                        +{v.phoneNumber}
                      </button>
                    </TableCell>
                    <TableCell>{v.count}</TableCell>
                    <TableCell className="max-w-xs truncate">{v.words.join(", ")}</TableCell>
                    <TableCell className="text-muted-foreground">{timeAgo(v.lastViolation)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
      <WarningsTable url={url} deviceId={deviceId} phone={phone} onPhoneChange={setPhone} />
    </div>
  );
}
