interface StatCardProps {
    label: string;
    value: number | string;
    hint?: string;
}

export function StatCard({ label, value, hint }: StatCardProps) {
    return (
        <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
                {label}
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums text-foreground">
                {value}
            </p>
            {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
        </div>
    );
}
