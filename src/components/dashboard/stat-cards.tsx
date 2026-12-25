import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  blue: "bg-sky-500/10 text-sky-600",
  green: "bg-emerald-500/10 text-emerald-600",
  amber: "bg-amber-500/10 text-amber-600",
  purple: "bg-violet-500/10 text-violet-600",
} as const;

export function DashboardStatCards({
  items,
}: {
  items: {
    label: string;
    value: React.ReactNode;
    hint?: React.ReactNode;
    href?: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: keyof typeof TONES;
    trend?: number | null;
  }[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {items.map((item) => {
        const Icon = item.icon;
        const content = (
          <div className="flex items-start gap-3">
            <span className={cn("mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full", TONES[item.tone])}>
              <Icon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
              <p className="mt-0.5 text-[1.75rem] leading-none font-semibold tracking-tight">{item.value}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {item.hint ? <span>{item.hint}</span> : null}
                {item.trend != null ? (
                  <span
                    className={cn(
                      "inline-flex items-center gap-0.5 font-medium",
                      item.trend >= 0 ? "text-emerald-600" : "text-destructive",
                    )}
                  >
                    {item.trend >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                    {item.trend >= 0 ? "+" : ""}
                    {item.trend}%
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        );
        const className =
          "rounded-2xl border border-border/80 bg-card p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)] transition-colors hover:border-border";
        return item.href ? (
          <Link key={item.label} href={item.href} className={className}>
            {content}
          </Link>
        ) : (
          <div key={item.label} className={className}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
