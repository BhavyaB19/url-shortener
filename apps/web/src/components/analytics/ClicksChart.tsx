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

const dayLabel = (date: string) =>
    new Date(`${date}T00:00:00Z`).toLocaleDateString("en", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
    });

export function ClicksChart({
    data,
}: {
    data: { date: string; clicks: number }[];
}) {
    return (
        <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
            <h2 className="mb-4 text-base font-semibold text-foreground">
                Clicks over time
            </h2>
            <ResponsiveContainer width="100%" height={280}>
                <AreaChart
                    data={data}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                >
                    <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke="var(--border)"
                    />
                    <XAxis
                        dataKey="date"
                        tickFormatter={dayLabel}
                        minTickGap={24}
                        tick={{ fill: "var(--muted)", fontSize: 12 }}
                        axisLine={{ stroke: "var(--border)" }}
                        tickLine={false}
                    />
                    <YAxis
                        allowDecimals={false}
                        tick={{ fill: "var(--muted)", fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                    />
                    <Tooltip
                        labelFormatter={(d) => dayLabel(String(d))}
                        contentStyle={{
                            backgroundColor: "var(--surface)",
                            borderColor: "var(--border)",
                            borderRadius: "0.5rem",
                            color: "var(--foreground)",
                            fontSize: "0.875rem",
                        }}
                    />
                    <Area
                        type="monotone"
                        dataKey="clicks"
                        stroke="var(--accent)"
                        strokeWidth={2}
                        fill="var(--accent)"
                        fillOpacity={0.15}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
