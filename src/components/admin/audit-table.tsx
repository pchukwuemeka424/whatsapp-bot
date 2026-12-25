"use client";

import { useState } from "react";
import { EmptyState, ExportButton, Pager, TableSkeleton } from "@/components/page-parts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiList } from "@/hooks/use-api-list";
import { useDebounced } from "@/hooks/use-debounced";
import { formatDate } from "@/lib/format";

interface AuditRow {
  id: string;
  actorName: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
}

function humanAction(action: string) {
  return action.replace(/[._]/g, " ");
}

function humanDetails(details: Record<string, unknown> | null) {
  if (!details) return "—";
  return Object.entries(details)
    .map(([key, value]) => `${key.replace(/[A-Z]/g, (c) => ` ${c.toLowerCase()}`)}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" · ");
}

export function AuditTable() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const query = useDebounced(q, 300);
  const { data, error, loading } = useApiList<AuditRow>("/api/admin/logs?type=audit", { page, q: query });

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Search action or admin..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
          <ExportButton href="/api/export?type=audit" />
        </div>
        {error ? (
          <EmptyState>{error}</EmptyState>
        ) : loading && !data ? (
          <TableSkeleton cols={5} />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No admin actions yet">Role changes, deletions and maintenance tasks will appear here.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Admin</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Target</TableHead>
                <TableHead>Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(row.createdAt)}</TableCell>
                  <TableCell>@{row.actorName}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {humanAction(row.action)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {row.targetType ? `${row.targetType}${row.targetId ? ` · ${row.targetId.slice(0, 8)}` : ""}` : "—"}
                  </TableCell>
                  <TableCell className="max-w-sm text-sm text-muted-foreground">{humanDetails(row.details)}</TableCell>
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
