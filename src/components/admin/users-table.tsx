"use client";

import Link from "next/link";
import { useState } from "react";
import { FilterSelect } from "@/components/filter-select";
import { EmptyState, ExportButton, Pager, TableSkeleton } from "@/components/page-parts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApiList } from "@/hooks/use-api-list";
import { useDebounced } from "@/hooks/use-debounced";
import { timeAgo } from "@/lib/format";
import { UserActions, type AdminUserRow } from "./user-actions";

interface UserRow extends AdminUserRow {
  email: string;
  fullName: string;
  lastLogin: string | null;
  createdAt: string;
  deviceCount: number;
  connectedCount: number;
}

export function UsersTable({ currentUserId, isSuperAdmin }: { currentUserId: string; isSuperAdmin: boolean }) {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const query = useDebounced(q, 300);
  const { data, error, loading, reload } = useApiList<UserRow>("/api/admin/users", { page, q: query, role, status });

  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Search name, username or email..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
          <FilterSelect
            value={role}
            onChange={(value) => {
              setRole(value);
              setPage(1);
            }}
            placeholder="All roles"
            options={[
              { value: "user", label: "Users" },
              { value: "admin", label: "Admins" },
              { value: "super_admin", label: "Super admins" },
            ]}
          />
          <FilterSelect
            value={status}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
            placeholder="Any status"
            options={[
              { value: "active", label: "Active" },
              { value: "inactive", label: "Inactive" },
            ]}
          />
          <ExportButton href="/api/export?type=users" />
        </div>
        {error ? (
          <EmptyState>{error}</EmptyState>
        ) : loading && !data ? (
          <TableSkeleton cols={6} />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No users found">Try a different search or filter.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Devices</TableHead>
                <TableHead>Last login</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead>Activity</TableHead>
                <TableHead className="text-right">Access</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.items.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <Link href={`/admin/users/${user.id}`} className="grid hover:underline">
                      <span className="font-medium">
                        {user.fullName}
                        {user.id === currentUserId && (
                          <Badge variant="outline" className="ml-2">
                            You
                          </Badge>
                        )}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        @{user.username} · {user.email}
                      </span>
                    </Link>
                  </TableCell>
                  <TableCell>
                    {user.deviceCount}
                    <span className="text-xs text-muted-foreground"> ({user.connectedCount} online)</span>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{timeAgo(user.lastLogin)}</TableCell>
                  <TableCell className="text-muted-foreground">{timeAgo(user.createdAt)}</TableCell>
                  <TableCell>
                    <Link href={`/admin/activity?userId=${user.id}`} className="text-sm text-primary underline-offset-4 hover:underline">
                      View
                    </Link>
                  </TableCell>
                  <TableCell>
                    <UserActions
                      user={user}
                      currentUserId={currentUserId}
                      isSuperAdmin={isSuperAdmin}
                      onChanged={reload}
                      onDeleted={reload}
                    />
                  </TableCell>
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
