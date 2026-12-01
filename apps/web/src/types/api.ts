export interface User {
    id: string;
    email: string;
}

export interface AuthResponse { 
    user: User;
    accessToken: string;
    message: string;
}

export interface ShortUrl {
    id: string;
    shortCode: string;
    shortUrl: string;
    originalUrl: string;
    customAlias: string | null;
    expiresAt: string | null;   // ISO string
    createdAt: string;
    clicks: number;
}

export interface UrlListResponse {
    success: true;
    items: ShortUrl[];
    pagination: { total: number; page: number; limit: number; totalPages: number };
}

export interface CreateUrlResponse {
    success: true;
    shortCode: string;
    shortUrl: string;
    originalUrl: string;
    createdAt: string;
    expiresAt: string | null;
}

export interface AnalyticsSummary {
    success: true;
    totalClicks: number;
    uniqueVisitors: number;
}

export interface Breakdown {
    name: string;
    count: number;
}

export interface AnalyticsDetail {
    success: true;
    days: number;
    totalClicks: number;
    clicksByDay: { date: string; clicks: number }[];  // "2026-10-31", zero-filled
    referrers: Breakdown[];
    browsers: Breakdown[];
    devices: Breakdown[];
    operatingSystems: Breakdown[];
}

// Every error from the API has this shape
export interface ApiErrorBody {
    success: false;
    error: string;
    code: string;  // VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | GONE | TOO_MANY_REQUESTS | ...
    details?: { field: string; message: string }[];  // only on VALIDATION_ERROR
}