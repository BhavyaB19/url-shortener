"use client";

import { useState } from "react";
import Link from "next/link";
import { api, ApiError, errorMessage, fieldErrors } from "@/lib/api";
import { createUrlSchema } from "@/lib/schemas";
import { useAuth } from "@/context/AuthContext";
import { CopyButton } from "@/components/CopyButton";
import type { CreateUrlResponse } from "@/types/api";

interface ShortenFormProps {
    onCreated?: (url: CreateUrlResponse) => void;
}

export function ShortenForm({ onCreated }: ShortenFormProps) {
    const { status } = useAuth();

    const [originalUrl, setOriginalUrl] = useState("");
    const [alias, setAlias] = useState("");
    const [expiresAt, setExpiresAt] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [formError, setFormError] = useState<string | null>(null);
    const [result, setResult] = useState<CreateUrlResponse | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});
        setFormError(null);

        const trimmedAlias = alias.trim();
        let isoExpiresAt: string | undefined;

        if (expiresAt) {
            const parsed = new Date(expiresAt);
            if (Number.isNaN(parsed.getTime())) {
                setErrors({ expiresAt: "Please enter a valid date and time" });
                return;
            }
            isoExpiresAt = parsed.toISOString();
        }

        const payload = {
            originalUrl: originalUrl.trim(),
            ...(trimmedAlias ? { alias: trimmedAlias } : {}),
            ...(isoExpiresAt ? { expiresAt: isoExpiresAt } : {}),
        };

        const parsed = createUrlSchema.safeParse(payload);
        if (!parsed.success) {
            const nextErrors: Record<string, string> = {};
            for (const issue of parsed.error.issues) {
                const key = String(issue.path[0] ?? "");
                if (key && !nextErrors[key]) {
                    nextErrors[key] = issue.message;
                }
            }
            setErrors(nextErrors);
            return;
        }

        setSubmitting(true);
        try {
            const created = await api<CreateUrlResponse>("/api/urls", {
                method: "POST",
                body: JSON.stringify(parsed.data),
            });
            setResult(created);
            setOriginalUrl("");
            setAlias("");
            setExpiresAt("");
            onCreated?.(created);
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.code === "VALIDATION_ERROR") {
                    setErrors(fieldErrors(err));
                } else if (err.code === "CONFLICT") {
                    setErrors({ alias: "That alias is taken" });
                } else if (err.code === "TOO_MANY_REQUESTS") {
                    setFormError(
                        err.retryAfter
                            ? `You've made 10 links in the last minute. Try again in ${err.retryAfter}s.`
                            : errorMessage(err),
                    );
                } else {
                    setFormError(errorMessage(err));
                }
            } else {
                setFormError(errorMessage(err));
            }
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-4">
            <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-xl border border-border bg-surface p-5 shadow-xs space-y-4"
            >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="flex-1">
                        <label htmlFor="originalUrl" className="sr-only">
                            Long URL
                        </label>
                        <input
                            id="originalUrl"
                            name="originalUrl"
                            type="url"
                            placeholder="https://example.com/your/very/long/url"
                            value={originalUrl}
                            onChange={(e) => setOriginalUrl(e.target.value)}
                            aria-invalid={Boolean(errors.originalUrl)}
                            className="w-full rounded-lg border border-input bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
                        />
                        {errors.originalUrl && (
                            <p className="mt-1.5 text-sm text-danger">{errors.originalUrl}</p>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-colors hover:bg-accent-hover disabled:opacity-60 sm:shrink-0"
                    >
                        {submitting ? "Shortening…" : "Shorten"}
                    </button>
                </div>

                <details className="group">
                    <summary className="cursor-pointer select-none text-sm font-medium text-muted hover:text-foreground">
                        Options
                    </summary>

                    <div className="mt-3 grid gap-4 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="alias"
                                className="mb-1 block text-xs font-medium text-muted"
                            >
                                Custom alias (optional)
                            </label>
                            <input
                                id="alias"
                                name="alias"
                                type="text"
                                placeholder="my-link"
                                value={alias}
                                onChange={(e) => setAlias(e.target.value)}
                                aria-invalid={Boolean(errors.alias)}
                                className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
                            />
                            {errors.alias && (
                                <p className="mt-1 text-sm text-danger">{errors.alias}</p>
                            )}
                        </div>

                        <div>
                            <label
                                htmlFor="expiresAt"
                                className="mb-1 block text-xs font-medium text-muted"
                            >
                                Expires at (optional)
                            </label>
                            <input
                                id="expiresAt"
                                name="expiresAt"
                                type="datetime-local"
                                value={expiresAt}
                                onChange={(e) => setExpiresAt(e.target.value)}
                                aria-invalid={Boolean(errors.expiresAt)}
                                className="w-full rounded-lg border border-input bg-surface px-3 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
                            />
                            {errors.expiresAt && (
                                <p className="mt-1 text-sm text-danger">{errors.expiresAt}</p>
                            )}
                        </div>
                    </div>
                </details>

                {formError && (
                    <p className="rounded-lg bg-danger-soft px-3.5 py-2 text-sm text-danger">
                        {formError}
                    </p>
                )}
            </form>

            {status === "anonymous" && (
                <p className="text-sm text-muted">
                    <Link href="/login" className="font-medium text-accent hover:underline">
                        Log in
                    </Link>{" "}
                    to manage your links and see click stats.
                </p>
            )}

            {result && (
                <div className="rounded-xl border border-border bg-surface p-4 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <a
                            href={result.shortUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono text-base font-semibold text-accent hover:underline break-all"
                        >
                            {result.shortUrl}
                        </a>
                        <CopyButton text={result.shortUrl} />
                    </div>
                    <p className="mt-1.5 truncate text-sm text-muted" title={result.originalUrl}>
                        {result.originalUrl}
                    </p>
                </div>
            )}
        </div>
    );
}
