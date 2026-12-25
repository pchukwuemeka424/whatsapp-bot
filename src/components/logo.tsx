import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  href = "/",
  compact = false,
  inverted = false,
}: {
  href?: string;
  compact?: boolean;
  inverted?: boolean;
}) {
  return (
    <Link href={href} className="flex items-center gap-2.5 font-semibold tracking-tight">
      <span className="flex size-9 items-center justify-center rounded-xl bg-[#25D366] text-[11px] font-bold tracking-[0.04em] text-white">
        WA
      </span>
      {!compact && (
        <span className="grid leading-tight">
          <span className={cn("text-[15px] font-semibold", inverted ? "text-primary-foreground" : "text-foreground")}>Relay</span>
          <span className={cn("text-[15px] font-semibold", inverted ? "text-primary-foreground" : "text-foreground")}>Console</span>
        </span>
      )}
    </Link>
  );
}
