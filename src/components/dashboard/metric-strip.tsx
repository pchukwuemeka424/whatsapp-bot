import Link from "next/link";
import { cn } from "@/lib/utils";

export function MetricStrip({
  items,
}: {
  items: {
    label: string;
    value: React.ReactNode;
    hint?: React.ReactNode;
    href?: string;
  }[];
}) {
  const columns = items.length >= 6 ? "sm:grid-cols-2 xl:grid-cols-3" : items.length === 4 ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-3";

  return (
    <div className={cn("grid gap-4", columns)}>
      {items.map((item) => {
        const content = (
          <>
            <p className="text-sm font-medium text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-[1.75rem] leading-none font-semibold tracking-tight">{item.value}</p>
            {item.hint ? <p className="mt-2 text-xs text-muted-foreground">{item.hint}</p> : null}
          </>
        );
        const className = "rounded-2xl border border-border/80 bg-card p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]";
        return item.href ? (
          <Link key={item.label} href={item.href} className={cn(className, "transition-colors hover:border-border")}>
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
