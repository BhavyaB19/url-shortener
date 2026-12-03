export function stripProtocol(url: string): string {
    return url.replace(/^https?:\/\//, "");
}

export function formatFullDate(iso: string): string {
    return new Date(iso).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
    });
}

export function relativeTime(iso: string): string {
    const diffMs = Date.now() - new Date(iso).getTime();
    const diffSec = Math.floor(diffMs / 1000);

    if (diffSec < 60) return "just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) {
        return diffDays === 1 ? "1 day ago" : `${diffDays} days ago`;
    }
    const diffMonths = Math.floor(diffDays / 30);
    if (diffMonths < 12) {
        return diffMonths === 1 ? "1 month ago" : `${diffMonths} months ago`;
    }
    const diffYears = Math.floor(diffDays / 365);
    return diffYears === 1 ? "1 year ago" : `${diffYears} years ago`;
}

export interface UrlStatusBadge {
    label: string;
    tone: "active" | "warning" | "expired";
}

export function getUrlStatus(expiresAt: string | null): UrlStatusBadge {
    if (!expiresAt) {
        return { label: "Active", tone: "active" };
    }

    const diffMs = new Date(expiresAt).getTime() - Date.now();
    if (diffMs <= 0) {
        return { label: "Expired", tone: "expired" };
    }

    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    if (diffMs < sevenDaysMs) {
        const hours = Math.ceil(diffMs / (1000 * 60 * 60));
        if (hours < 24) {
            return {
                label: hours <= 1 ? "Expires in <1h" : `Expires in ${hours}h`,
                tone: "warning",
            };
        }
        const days = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        return {
            label: days === 1 ? "Expires in 1 day" : `Expires in ${days} days`,
            tone: "warning",
        };
    }

    return { label: "Active", tone: "active" };
}

export function formatHostname(referrer: string): string {
    if (!referrer || referrer.toLowerCase() === "direct") {
        return "Direct";
    }
    try {
        return new URL(referrer).hostname || referrer;
    } catch {
        return referrer;
    }
}
