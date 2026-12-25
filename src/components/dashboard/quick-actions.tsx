import Link from "next/link";
import { CalendarClock, ChevronRight, Filter, Layers, MessageCircle, Zap } from "lucide-react";
import { filtersHrefFor } from "@/components/dashboard/manage-filters-card";
import type { DeviceDTO } from "@/lib/types";

export function QuickActions({ devices }: { devices: DeviceDTO[] }) {
  const actions = [
    {
      href: "/devices/new",
      title: "Link a new device",
      description: "Add another WhatsApp line",
      icon: MessageCircle,
      iconClass: "bg-emerald-500/10 text-emerald-600",
    },
    {
      href: filtersHrefFor(devices),
      title: "Manage filters",
      description: "Choose words to block, warn, or censor",
      icon: Filter,
      iconClass: "bg-violet-500/10 text-violet-600",
    },
    {
      href: "/templates",
      title: "Manage templates",
      description: "Create and edit message templates",
      icon: Layers,
      iconClass: "bg-sky-500/10 text-sky-600",
    },
    {
      href: "/schedules",
      title: "Set a schedule",
      description: "Automate your messages",
      icon: CalendarClock,
      iconClass: "bg-violet-500/10 text-violet-600",
    },
  ];

  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-start gap-2 px-5 py-4">
        <Zap className="mt-0.5 size-4 text-sky-600" />
        <div>
          <h2 className="text-base font-semibold">Quick Actions</h2>
          <p className="mt-1 text-sm text-muted-foreground">Common tasks to manage your workspace.</p>
        </div>
      </div>
      <div className="grid gap-2 px-4 pb-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.title}
              href={action.href}
              className="flex items-center gap-3 rounded-xl border border-border/70 px-3 py-3 transition-colors hover:bg-muted/50"
            >
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${action.iconClass}`}>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{action.title}</span>
                <span className="block text-xs text-muted-foreground">{action.description}</span>
              </span>
              <ChevronRight className="size-4 text-muted-foreground" />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
