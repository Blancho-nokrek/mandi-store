"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, TrendingUp } from "lucide-react";
import { formatBDT } from "@/lib/constants";

export interface RevenueDataPoint {
  label: string;
  revenue: number;
  orders: number;
}

interface RevenueChartProps {
  dailyData: RevenueDataPoint[];
  monthlyData: RevenueDataPoint[];
}

export function RevenueChart({ dailyData, monthlyData }: RevenueChartProps) {
  const [mode, setMode] = useState<"daily" | "monthly">("daily");
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const data = mode === "daily" ? dailyData : monthlyData;

  const { maxRevenue, totalRevenue, totalOrders } = useMemo(() => {
    const max = Math.max(...data.map((d) => d.revenue), 1000);
    const totalRev = data.reduce((sum, d) => sum + d.revenue, 0);
    const totalOrd = data.reduce((sum, d) => sum + d.orders, 0);
    return {
      maxRevenue: max,
      totalRevenue: totalRev,
      totalOrders: totalOrd,
    };
  }, [data]);

  const yTicks = useMemo(() => {
    return [1, 0.75, 0.5, 0.25, 0].map((ratio) => Math.round(maxRevenue * ratio));
  }, [maxRevenue]);

  const formatCompactTick = (val: number) => {
    if (val >= 100000) return `৳${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `৳${(val / 1000).toFixed(0)}k`;
    return `৳${val}`;
  };

  return (
    <div className="mandi-card p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-sky-primary" />
            <h2 className="text-base font-bold text-ink-primary">
              Revenue Analytics
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-ink-secondary">
            {mode === "daily"
              ? "Daily gross sales over the last 14 days"
              : "Monthly gross sales over the last 6 months"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-[11px] font-medium text-ink-secondary">
              Period Total ({totalOrders} orders)
            </p>
            <p className="flex items-center justify-end gap-1 text-sm font-bold text-sky-dark">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />
              {formatBDT(totalRevenue)}
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-card-border bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => {
                setMode("daily");
                setHoveredIndex(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === "daily"
                  ? "bg-sky-primary text-white shadow-sm"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("monthly");
                setHoveredIndex(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                mode === "monthly"
                  ? "bg-sky-primary text-white shadow-sm"
                  : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              Monthly
            </button>
          </div>
        </div>
      </div>

      {/* Mobile summary */}
      <div className="mt-3 flex items-center justify-between rounded-lg bg-sky-soft/50 px-3 py-2 sm:hidden">
        <span className="text-xs font-medium text-ink-secondary">
          Period Total ({totalOrders} orders)
        </span>
        <span className="text-sm font-bold text-sky-dark">
          {formatBDT(totalRevenue)}
        </span>
      </div>

      {/* Bar Chart */}
      <div className="mt-6">
        {data.length === 0 ? (
          <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-card-border bg-slate-50 text-sm text-ink-secondary">
            No revenue data available for this period yet.
          </div>
        ) : (
          <div className="relative flex h-64 gap-3">
            {/* Y-Axis */}
            <div className="flex w-12 shrink-0 flex-col justify-between pb-7 text-right text-[11px] font-medium text-slate-400">
              {yTicks.map((tick, idx) => (
                <span key={idx}>{formatCompactTick(tick)}</span>
              ))}
            </div>

            {/* Plot Area */}
            <div className="relative flex-1">
              {/* Horizontal Gridlines */}
              <div className="pointer-events-none absolute inset-0 bottom-7 flex flex-col justify-between">
                {yTicks.map((_, idx) => (
                  <div
                    key={idx}
                    className="w-full border-t border-dashed border-slate-200"
                  />
                ))}
              </div>

              {/* Bars */}
              <div className="relative z-10 flex h-full items-end gap-1.5 pb-7 pt-2 sm:gap-2.5">
                {data.map((point, index) => {
                  const heightPercent =
                    maxRevenue > 0
                      ? Math.max((point.revenue / maxRevenue) * 100, point.revenue > 0 ? 4 : 1)
                      : 1;
                  const isHovered = hoveredIndex === index;

                  return (
                    <div
                      key={`${mode}-${point.label}-${index}`}
                      className="group relative flex h-full flex-1 flex-col items-center justify-end"
                      onMouseEnter={() => setHoveredIndex(index)}
                      onMouseLeave={() => setHoveredIndex(null)}
                    >
                      {/* Tooltip */}
                      {isHovered && (
                        <div className="pointer-events-none absolute -top-2 z-20 -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1.5 text-center text-[11px] text-white shadow-lg">
                          <p className="font-bold text-sky-300">
                            {formatBDT(point.revenue)}
                          </p>
                          <p className="text-[10px] text-slate-300">
                            {point.label} &bull; {point.orders}{" "}
                            {point.orders === 1 ? "order" : "orders"}
                          </p>
                        </div>
                      )}

                      {/* Bar */}
                      <div className="flex h-full w-full items-end justify-center">
                        <div
                          style={{ height: `${heightPercent}%` }}
                          className={`w-full max-w-[38px] rounded-t-md transition-all duration-300 ${
                            point.revenue > 0
                              ? isHovered
                                ? "bg-sky-dark shadow-md shadow-sky-primary/30"
                                : "bg-gradient-to-t from-sky-dark to-sky-primary"
                              : "bg-slate-200"
                          }`}
                        />
                      </div>

                      {/* X-Axis Label */}
                      <span
                        className={`absolute -bottom-6 max-w-full truncate text-[10px] font-medium ${
                          isHovered
                            ? "font-bold text-sky-dark"
                            : "text-ink-secondary"
                        }`}
                      >
                        {point.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
