"use client";

import { useState } from "react";

export function CopyButton({
    text,
    className = "",
}: {
    text: string;
    className?: string;
}) {
    const [copied, setCopied] = useState(false);

    const copy = async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
    };

    return (
        <button
            type="button"
            onClick={copy}
            className={`rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-muted ${className}`}
        >
            {copied ? "Copied" : "Copy"}
        </button>
    );
}
