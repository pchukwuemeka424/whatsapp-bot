"use client";

import { useEffect, useState } from "react";
import { Calendar } from "lucide-react";
import { TrendChart, type SeriesPoint } from "@/components/charts";
import { apiFetch } from "@/lib/client/api";

const RANGES = [
  { days: 7, label: "Last 7 days" },
  { days: 14, label: "Last 14 days" },
  { days: 30, label: "Last 30 days" },
];

export function DashboardAnalytics({ scope }: { scope?: "all" }) {
  const [days, setDays] = useState(14);
  const [series, setSeries] = useState<SeriesPoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const query = scope === "all" ? `?days=${days}&scope=all` : `?days=${days}`;
    let cancelled = false;
    apiFetch<{ series: SeriesPoint[] }>(`/api/analytics${query}`)
      .then((data) => {
        if (!cancelled) setSeries(data.series);
      })
      .catch(() => {
        if (!cancelled) setSeries([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [scope, days]);

  return (
    <TrendChart
      title="Traffic"
      description={`Logged messages and filter events over the last ${days} days.`}
      loading={loading}
      data={series}
      headerAction={
        <label className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border/80 bg-background px-2 text-xs text-muted-foreground">
          <Calendar className="size-3.5" />
          <select
            value={days}
            onChange={(event) => {
              setDays(Number(event.target.value));
              setLoading(true);
            }}
            className="bg-transparent text-foreground outline-none"
            aria-label="Traffic range"
          >
            {RANGES.map((range) => (
              <option key={range.days} value={range.days}>
                {range.label}
              </option>
            ))}
          </select>
        </label>
      }
      series={[
        { key: "messages", label: "Messages", color: "#2563eb" },
        { key: "warnings", label: "Filter Events", color: "#93c5fd" },
      ]}
    />
  );
}
