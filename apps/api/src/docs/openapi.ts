import { env } from "../lib/env.js";
export const openApiSpec = {
    openapi: "3.0.3",
    info: {
        title: "URL Shortener API",
        version: "1.0.0",
        description:
            "Scalable URL shortener API with JWT authentication, Redis caching, rate limiting, and BullMQ click analytics.",
    },
    servers: [
        {
            url: env.BASE_URL,
            description: "API server",
        },
    ],
    tags: [
        { name: "Health", description: "Service health checks" },
        { name: "Auth", description: "Registration, login, and JWT session management" },
        { name: "URLs", description: "Shorten, list, update, and delete URLs" },
        { name: "Analytics", description: "Click counts and visitor breakdowns" },
        { name: "Redirect", description: "Public short code redirection" },
    ],
    components: {
        securitySchemes: {
            bearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT",
                description: "Access token returned by /api/auth/login, /register, or /refresh",
            },
            refreshCookie: {
                type: "apiKey",
                in: "cookie",
                name: "refreshToken",
                description: "HttpOnly refresh token cookie scoped to /api/auth",
            },
        },
        schemas: {
            User: {
                type: "object",
                properties: {
                    id: { type: "string", format: "uuid" },
                    email: { type: "string", format: "email" },
                },
                required: ["id", "email"],
            },
            AuthResponse: {
                type: "object",
                properties: {
                    user: { $ref: "#/components/schemas/User" },
                    accessToken: { type: "string" },
                    message: { type: "string" },
                },
                required: ["user", "accessToken", "message"],
            },
            ShortUrl: {
                type: "object",
                properties: {
                    id: { type: "string", format: "uuid" },
                    shortCode: { type: "string", example: "abc1234" },
                    shortUrl: { type: "string", format: "uri", example: "http://localhost:3001/abc1234" },
                    originalUrl: { type: "string", format: "uri", example: "https://example.com/long/path" },
                    customAlias: { type: "string", nullable: true },
                    expiresAt: { type: "string", format: "date-time", nullable: true },
                    createdAt: { type: "string", format: "date-time" },
                    clicks: { type: "integer", example: 42 },
                },
                required: ["id", "shortCode", "shortUrl", "originalUrl", "customAlias", "expiresAt", "createdAt", "clicks"],
            },
            CreateUrlRequest: {
                type: "object",
                properties: {
                    originalUrl: { type: "string", format: "uri", example: "https://example.com" },
                    alias: {
                        type: "string",
                        minLength: 3,
                        maxLength: 20,
                        pattern: "^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$",
                        example: "my-link",
                    },
                    expiresAt: { type: "string", format: "date-time", nullable: true },
                },
                required: ["originalUrl"],
            },
            CreateUrlResponse: {
                type: "object",
                properties: {
                    success: { type: "boolean", example: true },
                    shortCode: { type: "string" },
                    shortUrl: { type: "string", format: "uri" },
                    originalUrl: { type: "string", format: "uri" },
                    createdAt: { type: "string", format: "date-time" },
                    expiresAt: { type: "string", format: "date-time", nullable: true },
                },
                required: ["success", "shortCode", "shortUrl", "originalUrl", "createdAt", "expiresAt"],
            },
            UrlListResponse: {
                type: "object",
                properties: {
                    success: { type: "boolean", example: true },
                    items: { type: "array", items: { $ref: "#/components/schemas/ShortUrl" } },
                    pagination: {
                        type: "object",
                        properties: {
                            total: { type: "integer" },
                            page: { type: "integer" },
                            limit: { type: "integer" },
                            totalPages: { type: "integer" },
                        },
                        required: ["total", "page", "limit", "totalPages"],
                    },
                },
                required: ["success", "items", "pagination"],
            },
            AnalyticsSummary: {
                type: "object",
                properties: {
                    success: { type: "boolean", example: true },
                    totalClicks: { type: "integer" },
                    uniqueVisitors: { type: "integer" },
                },
                required: ["success", "totalClicks", "uniqueVisitors"],
            },
            BreakdownItem: {
                type: "object",
                properties: {
                    name: { type: "string" },
                    count: { type: "integer" },
                },
                required: ["name", "count"],
            },
            AnalyticsDetail: {
                type: "object",
                properties: {
                    success: { type: "boolean", example: true },
                    days: { type: "integer" },
                    totalClicks: { type: "integer" },
                    clicksByDay: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                date: { type: "string", example: "2026-10-31" },
                                clicks: { type: "integer" },
                            },
                            required: ["date", "clicks"],
                        },
                    },
                    referrers: { type: "array", items: { $ref: "#/components/schemas/BreakdownItem" } },
                    browsers: { type: "array", items: { $ref: "#/components/schemas/BreakdownItem" } },
                    devices: { type: "array", items: { $ref: "#/components/schemas/BreakdownItem" } },
                    operatingSystems: { type: "array", items: { $ref: "#/components/schemas/BreakdownItem" } },
                },
                required: ["success", "days", "totalClicks", "clicksByDay", "referrers", "browsers", "devices", "operatingSystems"],
            },
            ApiError: {
                type: "object",
                properties: {
                    success: { type: "boolean", example: false },
                    error: { type: "string" },
                    code: {
                        type: "string",
                        example: "VALIDATION_ERROR",
                    },
                    details: {
                        type: "array",
                        items: {
                            type: "object",
                            properties: {
                                field: { type: "string" },
                                message: { type: "string" },
                            },
                        },
                    },
                },
                required: ["success", "error", "code"],
            },
        },
        responses: {
            ErrorResponse: {
                description: "Error response",
                content: {
                    "application/json": {
                        schema: { $ref: "#/components/schemas/ApiError" },
                    },
                },
            },
        },
    },
    paths: {
        "/api/health": {
            get: {
                tags: ["Health"],
                summary: "Health check",
                responses: {
                    200: { description: "Service is healthy" },
                },
            },
        },
        "/api/auth/register": {
            post: {
                tags: ["Auth"],
                summary: "Register a new user",
                description: "Rate limited to 5 requests/minute per IP. Sets HttpOnly refreshToken cookie.",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    email: { type: "string", format: "email" },
                                    password: { type: "string", minLength: 8, maxLength: 128 },
                                },
                                required: ["email", "password"],
                            },
                        },
                    },
                },
                responses: {
                    201: {
                        description: "User registered",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } } },
                    },
                    400: { $ref: "#/components/responses/ErrorResponse" },
                    409: { $ref: "#/components/responses/ErrorResponse" },
                    429: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
        },
        "/api/auth/login": {
            post: {
                tags: ["Auth"],
                summary: "Log in with email and password",
                description: "Rate limited to 5 requests/minute per IP. Sets HttpOnly refreshToken cookie.",
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    email: { type: "string", format: "email" },
                                    password: { type: "string" },
                                },
                                required: ["email", "password"],
                            },
                        },
                    },
                },
                responses: {
                    200: {
                        description: "Login successful",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } } },
                    },
                    400: { $ref: "#/components/responses/ErrorResponse" },
                    401: { $ref: "#/components/responses/ErrorResponse" },
                    429: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
        },
        "/api/auth/refresh": {
            post: {
                tags: ["Auth"],
                summary: "Refresh access token",
                description: "Rotates the HttpOnly refreshToken cookie and returns a new access token. Rate limited to 30/min per IP.",
                security: [{ refreshCookie: [] }],
                responses: {
                    200: {
                        description: "Session refreshed",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/AuthResponse" } } },
                    },
                    401: { $ref: "#/components/responses/ErrorResponse" },
                    429: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
        },
        "/api/auth/logout": {
            post: {
                tags: ["Auth"],
                summary: "Log out and revoke refresh token",
                security: [{ refreshCookie: [] }],
                responses: {
                    200: { description: "Logged out and cookie cleared" },
                },
            },
        },
        "/api/auth/me": {
            get: {
                tags: ["Auth"],
                summary: "Get current authenticated user",
                security: [{ bearerAuth: [] }],
                responses: {
                    200: {
                        description: "Current user",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    properties: { user: { $ref: "#/components/schemas/User" } },
                                },
                            },
                        },
                    },
                    401: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
        },
        "/api/urls": {
            post: {
                tags: ["URLs"],
                summary: "Create a short URL",
                description: "Authentication is optional. Rate limited to 10 requests/minute per IP.",
                security: [{}, { bearerAuth: [] }],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: { $ref: "#/components/schemas/CreateUrlRequest" },
                        },
                    },
                },
                responses: {
                    201: {
                        description: "Short URL created",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/CreateUrlResponse" } } },
                    },
                    400: { $ref: "#/components/responses/ErrorResponse" },
                    409: { $ref: "#/components/responses/ErrorResponse" },
                    429: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
            get: {
                tags: ["URLs"],
                summary: "List authenticated user's URLs",
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
                    { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 50, default: 10 } },
                ],
                responses: {
                    200: {
                        description: "Paginated URL list",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/UrlListResponse" } } },
                    },
                    401: { $ref: "#/components/responses/ErrorResponse" },
                    429: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
        },
        "/api/urls/{id}": {
            get: {
                tags: ["URLs"],
                summary: "Get details for a single URL",
                security: [{ bearerAuth: [] }],
                parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
                responses: {
                    200: {
                        description: "URL details",
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    properties: {
                                        success: { type: "boolean", example: true },
                                        url: { $ref: "#/components/schemas/ShortUrl" },
                                    },
                                },
                            },
                        },
                    },
                    401: { $ref: "#/components/responses/ErrorResponse" },
                    403: { $ref: "#/components/responses/ErrorResponse" },
                    404: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
            patch: {
                tags: ["URLs"],
                summary: "Update URL expiration",
                security: [{ bearerAuth: [] }],
                parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    expiresAt: { type: "string", format: "date-time", nullable: true },
                                },
                            },
                        },
                    },
                },
                responses: {
                    200: { description: "URL updated" },
                    400: { $ref: "#/components/responses/ErrorResponse" },
                    401: { $ref: "#/components/responses/ErrorResponse" },
                    403: { $ref: "#/components/responses/ErrorResponse" },
                    404: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
            delete: {
                tags: ["URLs"],
                summary: "Delete a URL",
                security: [{ bearerAuth: [] }],
                parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
                responses: {
                    200: { description: "URL deleted" },
                    401: { $ref: "#/components/responses/ErrorResponse" },
                    403: { $ref: "#/components/responses/ErrorResponse" },
                    404: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
        },
        "/api/urls/{id}/analytics/summary": {
            get: {
                tags: ["Analytics"],
                summary: "Get all-time click summary for a URL",
                security: [{ bearerAuth: [] }],
                parameters: [{ name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
                responses: {
                    200: {
                        description: "Analytics summary",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/AnalyticsSummary" } } },
                    },
                    401: { $ref: "#/components/responses/ErrorResponse" },
                    403: { $ref: "#/components/responses/ErrorResponse" },
                    404: { $ref: "#/components/responses/ErrorResponse" },
                    429: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
        },
        "/api/urls/{id}/analytics": {
            get: {
                tags: ["Analytics"],
                summary: "Get time-series and breakdown analytics for a URL",
                security: [{ bearerAuth: [] }],
                parameters: [
                    { name: "id", in: "path", required: true, schema: { type: "string", format: "uuid" } },
                    { name: "days", in: "query", schema: { type: "integer", minimum: 1, maximum: 90, default: 7 } },
                ],
                responses: {
                    200: {
                        description: "Analytics detail",
                        content: { "application/json": { schema: { $ref: "#/components/schemas/AnalyticsDetail" } } },
                    },
                    400: { $ref: "#/components/responses/ErrorResponse" },
                    401: { $ref: "#/components/responses/ErrorResponse" },
                    403: { $ref: "#/components/responses/ErrorResponse" },
                    404: { $ref: "#/components/responses/ErrorResponse" },
                    429: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
        },
        "/{shortCode}": {
            get: {
                tags: ["Redirect"],
                summary: "Redirect to the original URL",
                parameters: [{ name: "shortCode", in: "path", required: true, schema: { type: "string" } }],
                responses: {
                    302: { description: "Redirects to originalUrl" },
                    404: { $ref: "#/components/responses/ErrorResponse" },
                    410: { $ref: "#/components/responses/ErrorResponse" },
                    429: { $ref: "#/components/responses/ErrorResponse" },
                },
            },
        },
    },
};
