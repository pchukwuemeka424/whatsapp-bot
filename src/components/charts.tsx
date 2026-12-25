"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface SeriesPoint {
  date: string;
  messages?: number;
  warnings?: number;
  count?: number;
}

export function Sparkline({ data, dataKey = "count" }: { data: SeriesPoint[]; dataKey?: string }) {
  if (!data.length) return null;
  return (
    <div className="h-10">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data}>
          <Area type="monotone" dataKey={dataKey} stroke="var(--chart-1)" fill="var(--chart-1)" fillOpacity={0.15} strokeWidth={1.5} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function TrendChart({
  title,
  description,
  data,
  series,
  loading,
  headerAction,
}: {
  title: string;
  description?: string;
  data: SeriesPoint[];
  series: { key: string; label: string; color?: string }[];
  loading?: boolean;
  headerAction?: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
      <div className="flex items-start justify-between gap-4 px-5 py-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <span className="inline-flex size-4 items-end gap-0.5">
              <span className="h-2 w-1 rounded-sm bg-sky-500" />
              <span className="h-3.5 w-1 rounded-sm bg-sky-600" />
              <span className="h-2.5 w-1 rounded-sm bg-sky-400" />
            </span>
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {headerAction}
      </div>
      <div className="px-3 pb-4">
        {loading ? (
          <div className="mx-2 h-64 animate-pulse rounded-lg bg-muted" />
        ) : data.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Not enough activity to chart yet.</p>
        ) : (
          <>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data} barGap={2} barCategoryGap="28%">
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="4 6" />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} width={28} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--popover)",
                      border: "1px solid var(--border)",
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  {series.map((item) => (
                    <Bar key={item.key} dataKey={item.key} name={item.label} fill={item.color ?? "var(--chart-1)"} radius={[4, 4, 0, 0]} maxBarSize={18} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex items-center justify-center gap-5 text-xs text-muted-foreground">
              {series.map((item) => (
                <span key={item.key} className="inline-flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ background: item.color ?? "var(--chart-1)" }} />
                  {item.label}
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
