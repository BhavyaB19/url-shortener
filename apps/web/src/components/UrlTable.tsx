"use client";

import { useState } from "react";
import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import {
    formatFullDate,
    getUrlStatus,
    relativeTime,
    stripProtocol,
} from "@/lib/format";
import type { ShortUrl } from "@/types/api";

interface UrlTableProps {
    items: ShortUrl[];
    onDelete: (id: string) => Promise<void>;
}

const badgeStyles: Record<"active" | "warning" | "expired", string> = {
    active: "bg-success-soft text-success",
    warning: "bg-warning-soft text-warning",
    expired: "bg-danger-soft text-danger",
};

function StatusBadge({ expiresAt }: { expiresAt: string | null }) {
    const status = getUrlStatus(expiresAt);
    return (
        <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${badgeStyles[status.tone]}`}
        >
            {status.label}
        </span>
    );
}

export function UrlTable({ items, onDelete }: UrlTableProps) {
    const [confirmingId, setConfirmingId] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const handleConfirmDelete = async (id: string) => {
        setDeletingId(id);
        try {
            await onDelete(id);
            setConfirmingId(null);
        } finally {
            setDeletingId(null);
        }
    };

    const renderActions = (item: ShortUrl) => {
        if (confirmingId === item.id) {
            const busy = deletingId === item.id;
            return (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted">Delete this link?</span>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleConfirmDelete(item.id)}
                        className="font-semibold text-danger hover:underline disabled:opacity-50"
                    >
                        {busy ? "Deleting…" : "Delete"}
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => setConfirmingId(null)}
                        className="text-muted hover:text-foreground disabled:opacity-50"
                    >
                        Cancel
                    </button>
                </div>
            );
        }

        return (
            <div className="flex items-center gap-3 text-sm">
                <Link
                    href={`/dashboard/${item.id}`}
                    className="font-medium text-accent hover:underline"
                >
                    Analytics
                </Link>
                <button
                    type="button"
                    onClick={() => setConfirmingId(item.id)}
                    className="font-medium text-muted transition-colors hover:text-danger"
                >
                    Delete
                </button>
            </div>
        );
    };

    return (
        <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto rounded-xl border border-border bg-surface shadow-xs md:block">
                <table className="w-full border-collapse text-left text-sm">
                    <thead>
                        <tr className="border-b border-border bg-surface-muted text-xs uppercase tracking-wider text-muted">
                            <th className="px-4 py-3 font-semibold">Short link</th>
                            <th className="px-4 py-3 font-semibold">Destination</th>
                            <th className="px-4 py-3 text-right font-semibold">Clicks</th>
                            <th className="px-4 py-3 font-semibold">Status</th>
                            <th className="px-4 py-3 font-semibold">Created</th>
                            <th className="px-4 py-3 font-semibold">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {items.map((item) => (
                            <tr
                                key={item.id}
                                className="transition-colors hover:bg-surface-muted/60"
                            >
                                <td className="px-4 py-3.5">
                                    <div className="flex items-center gap-2">
                                        <a
                                            href={item.shortUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="font-mono font-medium text-accent hover:underline"
                                        >
                                            {stripProtocol(item.shortUrl)}
                                        </a>
                                        <CopyButton
                                            text={item.shortUrl}
                                            className="px-2 py-0.5 text-xs"
                                        />
                                    </div>
                                </td>
                                <td className="max-w-xs px-4 py-3.5">
                                    <p
                                        className="truncate text-muted"
                                        title={item.originalUrl}
                                    >
                                        {item.originalUrl}
                                    </p>
                                </td>
                                <td className="px-4 py-3.5 text-right font-medium tabular-nums text-foreground">
                                    {item.clicks}
                                </td>
                                <td className="px-4 py-3.5">
                                    <StatusBadge expiresAt={item.expiresAt} />
                                </td>
                                <td className="px-4 py-3.5 whitespace-nowrap text-muted">
                                    <span title={formatFullDate(item.createdAt)}>
                                        {relativeTime(item.createdAt)}
                                    </span>
                                </td>
                                <td className="px-4 py-3.5 whitespace-nowrap">
                                    {renderActions(item)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
                {items.map((item) => (
                    <div
                        key={item.id}
                        className="space-y-3 rounded-xl border border-border bg-surface p-4 shadow-xs"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <a
                                href={item.shortUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-sm font-semibold text-accent hover:underline break-all"
                            >
                                {stripProtocol(item.shortUrl)}
                            </a>
                            <CopyButton
                                text={item.shortUrl}
                                className="shrink-0 px-2.5 py-1 text-xs"
                            />
                        </div>

                        <p
                            className="truncate text-sm text-muted"
                            title={item.originalUrl}
                        >
                            {item.originalUrl}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                            <div className="flex items-center gap-2">
                                <StatusBadge expiresAt={item.expiresAt} />
                                <span title={formatFullDate(item.createdAt)}>
                                    {relativeTime(item.createdAt)}
                                </span>
                            </div>
                            <span className="font-medium tabular-nums text-foreground">
                                {item.clicks} {item.clicks === 1 ? "click" : "clicks"}
                            </span>
                        </div>

                        <div className="border-t border-border pt-2.5">
                            {renderActions(item)}
                        </div>
                    </div>
                ))}
            </div>
        </>
    );
}
