"use client";

import {
    Bar,
    BarChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import type { Breakdown } from "@/types/api";

interface BreakdownChartProps {
    title: string;
    data: Breakdown[];
    formatName?: (name: string) => string;
}

export function BreakdownChart({
    title,
    data,
    formatName,
}: BreakdownChartProps) {
    const items = data.slice(0, 8).map((item) => ({
        name: formatName ? formatName(item.name) : item.name || "Unknown",
        count: item.count,
    }));

    return (
        <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
            <h3 className="mb-4 text-base font-semibold text-foreground">
                {title}
            </h3>

            {items.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted">
                    No data for this period.
                </p>
            ) : (
                <ResponsiveContainer
                    width="100%"
                    height={Math.max(180, items.length * 38)}
                >
                    <BarChart
                        data={items}
                        layout="vertical"
                        margin={{ top: 0, right: 16, left: 0, bottom: 0 }}
                    >
                        <XAxis
                            type="number"
                            allowDecimals={false}
                            tick={{ fill: "var(--muted)", fontSize: 12 }}
                            axisLine={{ stroke: "var(--border)" }}
                            tickLine={false}
                        />
                        <YAxis
                            type="category"
                            dataKey="name"
                            width={120}
                            tick={{ fill: "var(--foreground)", fontSize: 12 }}
                            axisLine={false}
                            tickLine={false}
                        />
                        <Tooltip
                            cursor={{ fill: "var(--surface-muted)" }}
                            contentStyle={{
                                backgroundColor: "var(--surface)",
                                borderColor: "var(--border)",
                                borderRadius: "0.5rem",
                                color: "var(--foreground)",
                                fontSize: "0.875rem",
                            }}
                        />
                        <Bar
                            dataKey="count"
                            name="Clicks"
                            fill="var(--accent)"
                            radius={[0, 4, 4, 0]}
                            barSize={20}
                        />
                    </BarChart>
                </ResponsiveContainer>
            )}
        </div>
    );
}
