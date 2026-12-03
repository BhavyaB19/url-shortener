"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { api, ApiError, errorMessage } from "@/lib/api";
import {
    formatFullDate,
    formatHostname,
    getUrlStatus,
    relativeTime,
    stripProtocol,
} from "@/lib/format";
import { CopyButton } from "@/components/CopyButton";
import { PageSpinner } from "@/components/PageSpinner";
import { StatCard } from "@/components/analytics/StatCard";
import { ClicksChart } from "@/components/analytics/ClicksChart";
import { BreakdownChart } from "@/components/analytics/BreakdownChart";
import type {
    AnalyticsDetail,
    AnalyticsSummary,
    ShortUrl,
} from "@/types/api";

const RANGE_OPTIONS = [7, 30, 90] as const;
type DaysRange = (typeof RANGE_OPTIONS)[number];

const badgeStyles: Record<"active" | "warning" | "expired", string> = {
    active: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    expired: "bg-danger-soft text-danger",
};

function parseDays(raw: string | null): DaysRange {
    const num = Number(raw);
    return RANGE_OPTIONS.includes(num as DaysRange) ? (num as DaysRange) : 7;
}

function toLocalInputValue(iso: string | null): string {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    const offset = d.getTimezoneOffset() * 60000;
    return new Date(d.getTime() - offset).toISOString().slice(0, 16);
}

function UrlDetailContent() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();
    const searchParams = useSearchParams();
    const days = parseDays(searchParams.get("days"));

    const [url, setUrl] = useState<ShortUrl | null>(null);
    const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
    const [detail, setDetail] = useState<AnalyticsDetail | null>(null);

    const [loading, setLoading] = useState(true);
    const [rangeLoading, setRangeLoading] = useState(false);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);

    const [editingExpiry, setEditingExpiry] = useState(false);
    const [expiryInput, setExpiryInput] = useState("");
    const [expirySaving, setExpirySaving] = useState(false);
    const [expiryError, setExpiryError] = useState<string | null>(null);

    const loadedKeyRef = useRef<string | null>(null);
    const daysRef = useRef<DaysRange>(days);
    daysRef.current = days;

    // Fetch all 3 endpoints on initial load, id change, or manual refresh
    useEffect(() => {
        let cancelled = false;
        const currentKey = `${id}:${reloadKey}`;
        loadedKeyRef.current = currentKey;

        setLoading(true);
        setNotFound(false);
        setError(null);

        Promise.all([
            api<{ success: true; url: ShortUrl }>(`/api/urls/${id}`),
            api<AnalyticsSummary>(`/api/urls/${id}/analytics/summary`),
            api<AnalyticsDetail>(
                `/api/urls/${id}/analytics?days=${daysRef.current}`,
            ),
        ])
            .then(([urlRes, summaryRes, detailRes]) => {
                if (cancelled) return;
                setUrl(urlRes.url);
                setSummary(summaryRes);
                setDetail(detailRes);
                setExpiryInput(toLocalInputValue(urlRes.url.expiresAt));
            })
            .catch((err) => {
                if (cancelled) return;
                if (
                    err instanceof ApiError &&
                    (err.status === 404 || err.status === 403)
                ) {
                    setNotFound(true);
                } else {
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
    }, [id, reloadKey]);

    // Refetch only the detail endpoint when the date range changes
    const prevDaysRef = useRef<DaysRange>(days);
    useEffect(() => {
        if (prevDaysRef.current === days) return;
        prevDaysRef.current = days;

        if (!url) return;

        let cancelled = false;
        setRangeLoading(true);

        api<AnalyticsDetail>(`/api/urls/${id}/analytics?days=${days}`)
            .then((detailRes) => {
                if (!cancelled) {
                    setDetail(detailRes);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(errorMessage(err));
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setRangeLoading(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [days, id, url]);

    const handleRangeChange = (nextDays: DaysRange) => {
        if (nextDays === days) return;
        router.replace(`/dashboard/${id}?days=${nextDays}`);
    };

    const handleSaveExpiry = async (nextIso: string | null) => {
        setExpiryError(null);
        setExpirySaving(true);
        try {
            const res = await api<{ success: true; url: ShortUrl }>(
                `/api/urls/${id}`,
                {
                    method: "PATCH",
                    body: JSON.stringify({ expiresAt: nextIso }),
                },
            );
            setUrl(res.url);
            setExpiryInput(toLocalInputValue(res.url.expiresAt));
            setEditingExpiry(false);
        } catch (err) {
            setExpiryError(errorMessage(err));
        } finally {
            setExpirySaving(false);
        }
    };

    const handleExpirySubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!expiryInput) {
            await handleSaveExpiry(null);
            return;
        }
        const parsed = new Date(expiryInput);
        if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
            setExpiryError("Expiry must be in the future.");
            return;
        }
        await handleSaveExpiry(parsed.toISOString());
    };

    if (loading) {
        return <PageSpinner />;
    }

    if (notFound) {
        return (
            <div className="mx-auto max-w-lg rounded-xl border border-border bg-surface p-8 text-center shadow-xs">
                <h1 className="text-xl font-bold text-foreground">
                    Link not found
                </h1>
                <p className="mt-2 text-sm text-muted">
                    This link does not exist or is not yours.
                </p>
                <Link
                    href="/dashboard"
                    className="mt-5 inline-block rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover"
                >
                    Back to dashboard
                </Link>
            </div>
        );
    }

    if (error && !url) {
        return (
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
        );
    }

    if (!url || !summary || !detail) {
        return null;
    }

    const statusBadge = getUrlStatus(url.expiresAt);

    return (
        <div className="space-y-8">
            {/* Back + Header */}
            <div className="space-y-4">
                <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground"
                >
                    ← Back to your links
                </Link>

                <div className="rounded-xl border border-border bg-surface p-5 shadow-xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                            <a
                                href={url.shortUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-xl font-bold text-accent hover:underline break-all"
                            >
                                {stripProtocol(url.shortUrl)}
                            </a>
                            <CopyButton text={url.shortUrl} />
                            <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${badgeStyles[statusBadge.tone]}`}
                            >
                                {statusBadge.label}
                            </span>
                        </div>

                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setExpiryError(null);
                                    setEditingExpiry((v) => !v);
                                }}
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
                            >
                                {editingExpiry ? "Cancel" : "Edit expiry"}
                            </button>
                            <button
                                type="button"
                                onClick={() => setReloadKey((k) => k + 1)}
                                className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted"
                            >
                                Refresh
                            </button>
                        </div>
                    </div>

                    <p
                        className="truncate text-sm text-muted"
                        title={url.originalUrl}
                    >
                        {url.originalUrl}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span title={formatFullDate(url.createdAt)}>
                            Created {relativeTime(url.createdAt)}
                        </span>
                        {url.expiresAt && (
                            <span title={formatFullDate(url.expiresAt)}>
                                Expires {formatFullDate(url.expiresAt)}
                            </span>
                        )}
                    </div>

                    {editingExpiry && (
                        <form
                            onSubmit={handleExpirySubmit}
                            className="mt-3 flex flex-wrap items-end gap-3 border-t border-border pt-3"
                        >
                            <div>
                                <label
                                    htmlFor="editExpiry"
                                    className="mb-1 block text-xs font-medium text-muted"
                                >
                                    Expiration date
                                </label>
                                <input
                                    id="editExpiry"
                                    type="datetime-local"
                                    value={expiryInput}
                                    onChange={(e) =>
                                        setExpiryInput(e.target.value)
                                    }
                                    className="rounded-lg border border-input bg-surface px-3 py-1.5 text-sm text-foreground focus:border-accent focus:outline-none"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={expirySaving}
                                className="rounded-lg bg-accent px-3.5 py-1.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60"
                            >
                                {expirySaving ? "Saving…" : "Save"}
                            </button>
                            {url.expiresAt && (
                                <button
                                    type="button"
                                    disabled={expirySaving}
                                    onClick={() => handleSaveExpiry(null)}
                                    className="rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:text-foreground disabled:opacity-60"
                                >
                                    Make permanent
                                </button>
                            )}
                            {expiryError && (
                                <p className="w-full text-sm text-danger">
                                    {expiryError}
                                </p>
                            )}
                        </form>
                    )}
                </div>
            </div>

            {/* Stat cards */}
            <div className="grid gap-4 sm:grid-cols-3">
                <StatCard
                    label="Total clicks"
                    value={summary.totalClicks}
                    hint="All time"
                />
                <StatCard
                    label="Unique visitors"
                    value={summary.uniqueVisitors}
                    hint="All time"
                />
                <StatCard
                    label={`Clicks (${days} days)`}
                    value={detail.totalClicks}
                    hint={`Last ${days} days`}
                />
            </div>

            {/* Range selector */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-semibold text-foreground">
                    Analytics
                </h2>
                <div
                    role="group"
                    aria-label="Date range"
                    className="inline-flex rounded-lg border border-border bg-surface p-1"
                >
                    {RANGE_OPTIONS.map((option) => {
                        const active = days === option;
                        return (
                            <button
                                key={option}
                                type="button"
                                onClick={() => handleRangeChange(option)}
                                disabled={rangeLoading}
                                className={`rounded-md px-3 py-1 text-sm font-medium transition-colors ${
                                    active
                                        ? "bg-accent text-accent-foreground"
                                        : "text-muted hover:text-foreground"
                                }`}
                            >
                                {option} days
                            </button>
                        );
                    })}
                </div>
            </div>

            {error && (
                <p className="rounded-lg bg-danger-soft px-4 py-2.5 text-sm text-danger">
                    {error}
                </p>
            )}

            {/* Charts or empty state */}
            {detail.totalClicks === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center space-y-3">
                    <p className="text-sm text-muted">
                        No clicks yet. Share your link to start seeing
                        analytics:
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                        <span className="font-mono text-sm font-semibold text-accent">
                            {url.shortUrl}
                        </span>
                        <CopyButton text={url.shortUrl} />
                    </div>
                </div>
            ) : (
                <div
                    className={`space-y-6 transition-opacity ${
                        rangeLoading ? "opacity-60" : ""
                    }`}
                >
                    <ClicksChart data={detail.clicksByDay} />

                    <div className="grid gap-6 lg:grid-cols-2">
                        <BreakdownChart
                            title="Top referrers"
                            data={detail.referrers}
                            formatName={formatHostname}
                        />
                        <BreakdownChart
                            title="Devices"
                            data={detail.devices}
                        />
                        <BreakdownChart
                            title="Browsers"
                            data={detail.browsers}
                        />
                        <BreakdownChart
                            title="Operating systems"
                            data={detail.operatingSystems}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

export default function UrlDetailPage() {
    return (
        <Suspense fallback={<PageSpinner />}>
            <UrlDetailContent />
        </Suspense>
    );
}
