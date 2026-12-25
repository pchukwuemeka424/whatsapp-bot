import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { DeviceStatus } from "@/lib/types";

const STYLES: Record<DeviceStatus, { label: string; className: string; dot: string }> = {
  connected: { label: "Connected", className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400", dot: "bg-emerald-500" },
  pending: { label: "Waiting for scan", className: "bg-amber-500/15 text-amber-700 dark:text-amber-400", dot: "bg-amber-500 animate-pulse" },
  initializing: { label: "Starting", className: "bg-sky-500/15 text-sky-700 dark:text-sky-400", dot: "bg-sky-500 animate-pulse" },
  disconnected: { label: "Disconnected", className: "bg-muted text-muted-foreground", dot: "bg-muted-foreground" },
  error: { label: "Error", className: "bg-destructive/15 text-destructive", dot: "bg-destructive" },
};

export function StatusBadge({ status, className }: { status: DeviceStatus; className?: string }) {
  const style = STYLES[status] ?? STYLES.disconnected;
  return (
    <Badge variant="secondary" className={cn("gap-1.5", style.className, className)}>
      <span className={cn("size-1.5 rounded-full", style.dot)} />
      {style.label}
    </Badge>
  );
}

const ACTION_STYLES: Record<string, string> = {
  block: "bg-destructive/15 text-destructive",
  blocked: "bg-destructive/15 text-destructive",
  warn: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  warned: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  replace: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
  filtered: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
};

export function ActionBadge({ action }: { action: string }) {
  return (
    <Badge variant="secondary" className={cn("capitalize", ACTION_STYLES[action])}>
      {action}
    </Badge>
  );
}
