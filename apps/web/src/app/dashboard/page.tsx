"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import { ShortenForm } from "@/components/ShortenForm";
import { UrlTable } from "@/components/UrlTable";
import { Pagination } from "@/components/Pagination";
import { PageSpinner } from "@/components/PageSpinner";
import type { UrlListResponse } from "@/types/api";

const PAGE_LIMIT = 10;

function TableSkeleton() {
    return (
        <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
            <div className="divide-y divide-border">
                {Array.from({ length: 5 }).map((_, i) => (
                    <div
                        key={i}
                        className="flex items-center justify-between gap-4 px-4 py-4"
                    >
                        <div className="h-4 w-36 animate-pulse rounded bg-border" />
                        <div className="hidden h-4 w-56 animate-pulse rounded bg-border sm:block" />
                        <div className="h-4 w-16 animate-pulse rounded bg-border" />
                    </div>
                ))}
            </div>
        </div>
    );
}

function DashboardContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawPage = Number(searchParams.get("page"));
    const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;

    const [data, setData] = useState<UrlListResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);

        api<UrlListResponse>(`/api/urls?page=${page}&limit=${PAGE_LIMIT}`)
            .then((res) => {
                if (!cancelled) {
                    setData(res);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(errorMessage(err));
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [page, reloadKey]);

    const goToPage = (nextPage: number) => {
        if (nextPage <= 1) {
            router.push("/dashboard");
        } else {
            router.push(`/dashboard?page=${nextPage}`);
        }
    };

    const handleCreated = () => {
        if (page === 1) {
            setReloadKey((k) => k + 1);
        } else {
            goToPage(1);
        }
    };

    const handleDelete = async (id: string) => {
        await api(`/api/urls/${id}`, { method: "DELETE" });
        if (data && data.items.length === 1 && page > 1) {
            goToPage(page - 1);
        } else {
            setReloadKey((k) => k + 1);
        }
    };

    const total = data?.pagination.total;

    return (
        <div className="space-y-8">
            <div className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                        Your links
                    </h1>
                    {total !== undefined && (
                        <span className="text-sm text-muted tabular-nums">
                            {total} {total === 1 ? "link" : "links"}
                        </span>
                    )}
                </div>

                <ShortenForm onCreated={handleCreated} />
            </div>

            {loading ? (
                <TableSkeleton />
            ) : error ? (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-danger-soft p-5">
                    <p className="text-sm text-danger">{error}</p>
                    <button
                        type="button"
                        onClick={() => setReloadKey((k) => k + 1)}
                        className="rounded-lg border border-border bg-surface px-3.5 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
                    >
                        Retry
                    </button>
                </div>
            ) : !data || data.items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center">
                    <p className="text-sm text-muted">
                        You haven&apos;t created any links yet. Paste a URL above to
                        get started.
                    </p>
                </div>
            ) : (
                <div className="space-y-4">
                    <UrlTable items={data.items} onDelete={handleDelete} />
                    <Pagination
                        page={data.pagination.page}
                        totalPages={data.pagination.totalPages}
                        onPageChange={goToPage}
                    />
                </div>
            )}
        </div>
    );
}

export default function DashboardPage() {
    return (
        <Suspense fallback={<PageSpinner />}>
            <DashboardContent />
        </Suspense>
    );
}
