"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { EmptyState } from "@/components/page-parts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useRealtimeRefresh } from "@/hooks/use-realtime";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { timeAgo } from "@/lib/format";
import type { ActivityItemDTO, ActivityPageDTO } from "@/lib/types";

const PAGE_SIZE = 20;
const COMPACT_SIZE = 8;

function activityUrl(limit: number, offset: number) {
  return `/api/activity?limit=${limit}&offset=${offset}`;
}

function mergeItems(existing: ActivityItemDTO[], incoming: ActivityItemDTO[]) {
  const seen = new Set(existing.map((item) => item.id));
  const next = [...existing];
  for (const item of incoming) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    next.push(item);
  }
  return next;
}

function ActivityRowsSkeleton({ rows }: { rows: number }) {
  return (
    <div className="grid gap-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="grid gap-2 rounded-lg px-2 py-2">
          <div className="flex items-center justify-between gap-3">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-12" />
          </div>
          <Skeleton className="h-4 w-3/4" />
        </div>
      ))}
    </div>
  );
}

export function ActivityFeed({ compact = false }: { compact?: boolean }) {
  const pageSize = compact ? COMPACT_SIZE : PAGE_SIZE;
  const [items, setItems] = useState<ActivityItemDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const nextOffset = useRef(0);
  const hasMoreRef = useRef(false);
  const loadingMoreRef = useRef(false);
  const generation = useRef(0);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const loadFirstPage = useCallback(() => {
    const requestId = ++generation.current;
    loadingMoreRef.current = false;
    apiFetch<ActivityPageDTO>(activityUrl(pageSize, 0))
      .then((data) => {
        if (requestId !== generation.current) return;
        setItems(data.items);
        setHasMore(!compact && data.hasMore);
        hasMoreRef.current = !compact && data.hasMore;
        nextOffset.current = data.nextOffset;
        setLoadingMore(false);
        setMoreError(null);
        setError(null);
      })
      .catch((err) => {
        if (requestId !== generation.current) return;
        setLoadingMore(false);
        setError(errorMessage(err));
      });
  }, [compact, pageSize]);

  const loadMore = useCallback(() => {
    if (compact || loadingMoreRef.current || !hasMoreRef.current) return;
    const requestId = generation.current;
    const offset = nextOffset.current;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setMoreError(null);
    apiFetch<ActivityPageDTO>(activityUrl(pageSize, offset))
      .then((data) => {
        if (requestId !== generation.current) return;
        setItems((prev) => mergeItems(prev ?? [], data.items));
        const more = data.hasMore && data.items.length > 0;
        setHasMore(more);
        hasMoreRef.current = more;
        nextOffset.current = data.nextOffset;
      })
      .catch((err) => {
        if (requestId !== generation.current) return;
        setMoreError(errorMessage(err));
      })
      .finally(() => {
        if (requestId !== generation.current) return;
        loadingMoreRef.current = false;
        setLoadingMore(false);
      });
  }, [compact, pageSize]);

  useEffect(loadFirstPage, [loadFirstPage]);
  useRealtimeRefresh(
    [{ table: "wa_message_logs", event: "INSERT" }, { table: "wa_warnings", event: "INSERT" }, { table: "wa_devices" }],
    loadFirstPage,
  );

  useEffect(() => {
    if (compact || !hasMore) return;
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) loadMore();
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [compact, hasMore, loadMore, items?.length]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Activity</CardTitle>
        {compact && (
          <Link href="/activity" className="text-sm text-primary underline-offset-4 hover:underline">
            View all
          </Link>
        )}
      </CardHeader>
      <CardContent>
        {error ? (
          <EmptyState>{error}</EmptyState>
        ) : !items ? (
          <ActivityRowsSkeleton rows={compact ? 4 : 6} />
        ) : items.length === 0 ? (
          compact ? (
            <p className="py-6 text-sm text-muted-foreground">Link a device to start collecting messages and filter events.</p>
          ) : (
            <EmptyState title="No activity yet">Link a device to start collecting messages and filter events.</EmptyState>
          )
        ) : (
          <div className="grid gap-3">
            <ol className="grid gap-3">
              {items.map((item) => (
                <li key={item.id}>
                  <Link href={item.href} className="grid gap-1 rounded-lg px-2 py-2 hover:bg-muted">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium">{item.title}</span>
                      <span className="text-xs text-muted-foreground">{timeAgo(item.createdAt)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Badge variant="outline" className="capitalize">
                        {item.kind}
                      </Badge>
                      {item.userName && <span className="truncate">{item.userName}</span>}
                      <span className="line-clamp-1">{item.detail}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ol>
            {!compact && hasMore && <div ref={sentinelRef} className="h-1" aria-hidden />}
            {!compact && loadingMore && (
              <p className="px-2 text-sm text-muted-foreground" aria-live="polite">
                Loading more...
              </p>
            )}
            {!compact && loadingMore && <ActivityRowsSkeleton rows={2} />}
            {!compact && moreError && (
              <button
                type="button"
                className="px-2 text-left text-sm text-destructive underline-offset-4 hover:underline"
                onClick={loadMore}
              >
                {moreError} Click to retry.
              </button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
