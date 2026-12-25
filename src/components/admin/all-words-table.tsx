"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { WordsTable } from "@/components/devices/blocked-words-manager";
import { FilterSelect } from "@/components/filter-select";
import { EmptyState, Pager, TableSkeleton } from "@/components/page-parts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useApiList } from "@/hooks/use-api-list";
import { useDebounced } from "@/hooks/use-debounced";
import { apiFetch, errorMessage } from "@/lib/client/api";
import type { BlockedWordDTO } from "@/lib/types";

export function AllWordsTable() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [scope, setScope] = useState("");
  const [action, setAction] = useState("");
  const query = useDebounced(q, 300);
  const { data, error, loading, reload } = useApiList<BlockedWordDTO>("/api/admin/blocked-words", {
    page,
    q: query,
    scope,
    action,
  });

  async function remove(id: string) {
    try {
      await apiFetch(`/api/admin/blocked-words/${id}`, { method: "DELETE" });
      toast.success("Rule deleted");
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
            placeholder="Search words..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
          <FilterSelect
            value={scope}
            onChange={(value) => {
              setScope(value);
              setPage(1);
            }}
            placeholder="All scopes"
            options={[
              { value: "global", label: "Global" },
              { value: "device", label: "Device" },
            ]}
          />
          <FilterSelect
            value={action}
            onChange={(value) => {
              setAction(value);
              setPage(1);
            }}
            placeholder="All actions"
            options={[
              { value: "block", label: "Block" },
              { value: "warn", label: "Warn" },
              { value: "replace", label: "Replace" },
            ]}
          />
          <Button variant="outline" size="icon" onClick={reload} aria-label="Refresh">
            <RefreshCw className={loading ? "animate-spin" : undefined} />
          </Button>
        </div>
        {error ? (
          <EmptyState>{error}</EmptyState>
        ) : loading && !data ? (
          <TableSkeleton />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No rules found">Add a global rule or wait for device owners to create their own.</EmptyState>
        ) : (
          data && <WordsTable words={data.items} onDelete={remove} showOwner />
        )}
        {data && data.total > 0 && <Pager page={data.page} pages={data.pages} total={data.total} onChange={setPage} />}
      </CardContent>
    </Card>
  );
}
