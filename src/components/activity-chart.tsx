"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RepoInsightResponse } from "@/lib/schemas";

// Charts are split into a separate bundle; the accessible values table remains in the main report.
export default function ActivityChart({
  weeks,
}: {
  weeks: RepoInsightResponse["commitActivity"];
}) {
  const shortDate = (value: string) =>
    new Date(value).toLocaleDateString("en", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  return (
    <div className="activity-chart" aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={weeks}
          margin={{ top: 18, right: 12, bottom: 0, left: -24 }}
          accessibilityLayer={false}
        >
          <defs>
            <linearGradient id="activity-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f766e" stopOpacity={0.24} />
              <stop offset="100%" stopColor="#0f766e" stopOpacity={0.01} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="#e3e9e6"
            strokeDasharray="3 5"
          />
          <XAxis
            dataKey="weekStart"
            tickFormatter={shortDate}
            axisLine={false}
            tickLine={false}
            minTickGap={36}
            tick={{ fill: "#52665e", fontSize: 11 }}
          />
          <YAxis
            allowDecimals={false}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#52665e", fontSize: 11 }}
          />
          <Tooltip
            labelFormatter={(value) =>
              `Week of ${shortDate(String(value))} (UTC)`
            }
            formatter={(value) => [`${value} observed commits`, "Activity"]}
          />
          <Area
            type="linear"
            dataKey="commits"
            stroke="#0f766e"
            strokeWidth={2.5}
            fill="url(#activity-fill)"
            connectNulls={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
