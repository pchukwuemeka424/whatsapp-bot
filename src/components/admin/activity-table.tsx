"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FilterSelect } from "@/components/filter-select";
import { EmptyState, ExportButton, TableSkeleton } from "@/components/page-parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDebounced } from "@/hooks/use-debounced";
import { useRealtimeRefresh } from "@/hooks/use-realtime";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { timeAgo } from "@/lib/format";
import type { ActivityItemDTO, ActivityPageDTO, UserDTO } from "@/lib/types";

const PAGE_SIZE = 25;

interface UserOption {
  id: string;
  fullName: string;
  username: string;
}

export function AdminActivityTable({
  lockedUserId,
  initialUserId,
}: {
  lockedUserId?: string;
  initialUserId?: string;
}) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [userId, setUserId] = useState(lockedUserId ?? initialUserId ?? "");
  const [users, setUsers] = useState<UserOption[]>([]);
  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState<{
    key: string;
    items: ActivityItemDTO[] | null;
    hasMore: boolean;
    error: string | null;
  }>({ key: "", items: null, hasMore: false, error: null });
  const query = useDebounced(q, 300);

  useEffect(() => {
    if (lockedUserId) return;
    apiFetch<{ items: (UserDTO & { deviceCount?: number })[] }>("/api/admin/users?limit=100")
      .then((data) => setUsers(data.items.map((user) => ({ id: user.id, fullName: user.fullName, username: user.username }))))
      .catch(() => setUsers([]));
  }, [lockedUserId]);

  const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (query) params.set("q", query);
  if (kind) params.set("kind", kind);
  if (userId) params.set("userId", userId);
  const requestUrl = `/api/admin/activity?${params}`;
  const key = `${requestUrl}#${reloadToken}`;
  const loading = state.key !== key;
  const items = state.items;
  const hasMore = state.hasMore;
  const error = state.error;

  useEffect(() => {
    let cancelled = false;
    apiFetch<ActivityPageDTO>(requestUrl)
      .then((data) => {
        if (!cancelled) setState({ key, items: data.items, hasMore: data.hasMore, error: null });
      })
      .catch((err) => {
        if (!cancelled) setState((prev) => ({ ...prev, key, error: errorMessage(err) }));
      });
    return () => {
      cancelled = true;
    };
  }, [requestUrl, key]);
  useRealtimeRefresh(
    [{ table: "wa_message_logs", event: "INSERT" }, { table: "wa_warnings", event: "INSERT" }, { table: "wa_devices" }],
    () => setReloadToken((value) => value + 1),
  );

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Search activity, user or device..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
          <FilterSelect
            value={kind}
            onChange={(value) => {
              setKind(value);
              setPage(1);
            }}
            placeholder="All activity"
            options={[
              { value: "message", label: "Messages" },
              { value: "warning", label: "Filter events" },
              { value: "device", label: "Device status" },
            ]}
          />
          {!lockedUserId && (
            <FilterSelect
              value={userId}
              onChange={(value) => {
                setUserId(value);
                setPage(1);
              }}
              placeholder="All users"
              options={users.map((user) => ({ value: user.id, label: `${user.fullName} (@${user.username})` }))}
            />
          )}
          <ExportButton href="/api/export?type=messages" label="Export messages" />
          <ExportButton href="/api/export?type=warnings" label="Export filter events" />
        </div>
        {error ? (
          <EmptyState>{error}</EmptyState>
        ) : loading && !items ? (
          <TableSkeleton cols={6} />
        ) : items && items.length === 0 ? (
          <EmptyState title="No activity found">Try another user, type, or search.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Device</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Activity</TableHead>
                <TableHead className="text-right">Open</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items?.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{timeAgo(item.createdAt)}</TableCell>
                  <TableCell>
                    {item.userId ? (
                      <Link href={`/admin/users/${item.userId}`} className="hover:underline">
                        {item.userName ?? "Unknown user"}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>{item.deviceName ?? "Deleted"}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {item.kind}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-sm">
                    <div className="grid gap-0.5">
                      <span className="font-medium">{item.title}</span>
                      <span className="line-clamp-1 text-xs text-muted-foreground">{item.detail}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Link href={item.href} className="text-sm text-primary underline-offset-4 hover:underline">
                      View
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {items && (page > 1 || hasMore) && (
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Page {page}</span>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>
                Previous
              </Button>
              <Button variant="outline" size="sm" disabled={!hasMore || loading} onClick={() => setPage((value) => value + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
