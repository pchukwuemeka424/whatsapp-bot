"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRealtimeRefresh } from "@/hooks/use-realtime";
import { apiFetch } from "@/lib/client/api";
import { timeAgo } from "@/lib/format";
import type { NotificationDTO } from "@/lib/types";

export function NotificationBell({ userId }: { userId: string }) {
  const [items, setItems] = useState<NotificationDTO[]>([]);
  const unread = items.filter((item) => !item.readAt).length;

  const load = useCallback(() => {
    apiFetch<{ items: NotificationDTO[] }>("/api/notifications")
      .then((data) => setItems(data.items))
      .catch(() => setItems([]));
  }, []);

  useEffect(load, [load]);
  useRealtimeRefresh([{ table: "wa_notifications", filter: `user_id=eq.${userId}` }], load);

  async function markAll() {
    await apiFetch("/api/notifications", { method: "PATCH", body: { all: true } }).catch(() => undefined);
    load();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" aria-label="Notifications" className="relative" />}
      >
        <Bell className="size-4" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 size-2 rounded-full bg-primary" />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between">
            Notifications
            {unread > 0 && (
              <button type="button" className="text-xs font-normal text-primary" onClick={markAll}>
                Mark all read
              </button>
            )}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        {items.length === 0 ? (
          <div className="px-2 py-6 text-center text-sm text-muted-foreground">No alerts yet.</div>
        ) : (
          items.slice(0, 8).map((item) => (
            <DropdownMenuItem key={item.id} render={<Link href={item.href || "/dashboard"} />} className="grid gap-0.5 py-2">
              <span className={item.readAt ? "text-muted-foreground" : "font-medium"}>{item.title}</span>
              <span className="line-clamp-2 text-xs text-muted-foreground">{item.body}</span>
              <span className="text-[11px] text-muted-foreground">{timeAgo(item.createdAt)}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
