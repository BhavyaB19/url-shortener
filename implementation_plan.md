# URL Shortener — Implementation Plan

## 1. High-Level Architecture

```mermaid
graph TB
    Client["Next.js Frontend<br/>(SSR + Client)"]
    API["Express API Server<br/>(TypeScript)"]
    Worker["BullMQ Worker<br/>(Analytics + Cleanup)"]
    PG["PostgreSQL"]
    Redis["Redis<br/>(Cache + Rate Limit + Queue)"]

    Client -->|HTTP| API
    API -->|Read/Write| PG
    API -->|Cache + Rate Limit| Redis
    API -->|Enqueue Jobs| Redis
    Worker -->|Process Jobs| Redis
    Worker -->|Write Analytics| PG
```

### Monorepo Layout

```
url-shortener/
├── apps/
│   ├── web/                  # Next.js frontend (TypeScript, Tailwind)
│   └── api/                  # Express backend  (TypeScript)
├── packages/
│   └── shared/               # Shared types, constants, validation schemas
├── docker/
│   ├── Dockerfile.api
│   ├── Dockerfile.web
│   └── Dockerfile.worker
├── docker-compose.yml
├── .github/workflows/ci.yml
├── package.json              # Workspace root (npm workspaces)
├── tsconfig.base.json
└── .env.example
```

> [!NOTE]
> The **worker** runs from the same `apps/api` codebase with a different entrypoint (`src/worker.ts`), so it shares models and utilities without a separate package. A dedicated Dockerfile simply changes the `CMD`.

### Key Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Monorepo manager | **npm workspaces** | Zero extra tooling; sufficient for 2 apps + 1 shared package. |
| API framework | **Express 5 + TypeScript** | Mature, massive ecosystem, easy to test with Supertest. |
| ORM | **Prisma** | Type-safe queries, excellent migration story, good PostgreSQL support. |
| Validation | **Zod** | Composes well with TypeScript; schemas are shareable between frontend and backend via `packages/shared`. |
| Auth | **JWT (access + refresh tokens)** | Stateless, horizontally scalable. Refresh tokens stored in DB for revocation. Cookies with `httpOnly` + `secure` flags. |
| Short-code generation | **NanoID (base58, 7 chars)** | ~2.1 trillion codes; collision-safe with DB unique constraint + retry loop. No sequential IDs to enumerate. |
| Queue | **BullMQ** | Production-grade, Redis-backed, retries/backoff/dead-letter built-in, same Redis instance. |
| Testing | **Vitest** | Fast, native ESM, good TypeScript support, compatible with Supertest. |

---

## 2. Data Models

```mermaid
erDiagram
    User {
        uuid id PK
        string email UK
        string passwordHash
        timestamp createdAt
        timestamp updatedAt
    }
    RefreshToken {
        uuid id PK
        uuid userId FK
        string tokenHash
        timestamp expiresAt
        timestamp createdAt
        boolean revoked
    }
    Url {
        uuid id PK
        string shortCode UK
        string originalUrl
        uuid userId FK "nullable (anonymous)"
        string customAlias UK "nullable"
        timestamp expiresAt "nullable"
        timestamp createdAt
        timestamp updatedAt
    }
    Click {
        uuid id PK
        uuid urlId FK
        timestamp clickedAt
        string referrer "nullable"
        string userAgent "nullable"
        string ip "nullable, hashed"
        string country "nullable"
        string deviceType "nullable"
        string browser "nullable"
        string os "nullable"
    }
    User ||--o{ Url : creates
    User ||--o{ RefreshToken : has
    Url ||--o{ Click : receives
```

### Database Indexes

| Table | Index | Purpose |
|---|---|---|
| `Url` | `UNIQUE(shortCode)` | Fast redirect lookup — the hottest path. |
| `Url` | `UNIQUE(customAlias) WHERE customAlias IS NOT NULL` | Partial unique index for aliases. |
| `Url` | `(userId, createdAt DESC)` | Dashboard listing. |
| `Url` | `(expiresAt) WHERE expiresAt IS NOT NULL` | Expired URL cleanup job. |
| `Click` | `(urlId, clickedAt DESC)` | Per-URL analytics queries. |
| `RefreshToken` | `(userId)` | Token lookup on refresh/revoke. |

> [!IMPORTANT]
> IP addresses are **hashed** (SHA-256) before storage. Raw IPs are never persisted. This provides uniqueness counting without storing PII.

---

## 3. API Endpoints

### Auth

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | No | Create account (email + password) |
| `POST` | `/api/auth/login` | No | Returns access token (short-lived) + sets refresh token cookie |
| `POST` | `/api/auth/refresh` | Cookie | Rotate refresh token, return new access token |
| `POST` | `/api/auth/logout` | Yes | Revoke refresh token |
| `GET` | `/api/auth/me` | Yes | Return current user profile |

### URLs

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/urls` | Optional | Shorten a URL (anonymous or authenticated) |
| `GET` | `/api/urls` | Yes | List user's URLs (paginated) |
| `GET` | `/api/urls/:id` | Yes | Get URL details + summary analytics |
| `DELETE` | `/api/urls/:id` | Yes | Delete URL + invalidate cache |
| `PATCH` | `/api/urls/:id` | Yes | Update expiration (owner only) |

### Redirects

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/:shortCode` | No | **302 redirect** to original URL. Enqueues analytics job. |

> [!NOTE]
> **302 (temporary)** rather than 301 because: (a) we need analytics on every visit, (b) URLs can expire, (c) owners may delete URLs. A 301 causes browsers to cache the redirect permanently, bypassing our server entirely.

### Analytics

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/urls/:id/analytics` | Yes | Detailed click analytics (time series, top referrers, devices, browsers) |
| `GET` | `/api/urls/:id/analytics/summary` | Yes | Quick summary (total clicks, unique visitors) |

### Health

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | No | Health check (DB + Redis connectivity) |

---

## 4. Caching Strategy

```mermaid
flowchart LR
    A["GET /:shortCode"] --> B{"Redis cache hit?"}
    B -->|Yes| C["Return cached originalUrl"]
    B -->|No| D["Query PostgreSQL"]
    D --> E{"Found & not expired?"}
    E -->|Yes| F["Write to Redis<br/>TTL = 1 hour"]
    F --> C
    E -->|No| G["404 / 410 Gone"]
```

| Concern | Approach |
|---|---|
| **Cache key** | `url:{shortCode}` → stores `originalUrl` as a simple string value. |
| **TTL** | 1 hour. Balances freshness vs. DB load. Popular URLs stay cached via natural access patterns. |
| **Invalidation** | On `DELETE` or expiration: explicitly `DEL url:{shortCode}` from Redis. |
| **Consistency** | Accept short staleness window (up to TTL). For deletes, immediate invalidation. |
| **Performance verification** | Log cache hit/miss ratio. Benchmark redirect latency with and without cache to prove value. |

---

## 5. Rate Limiting

| Endpoint Group | Limit | Window | Key |
|---|---|---|---|
| URL creation | 10 req | 1 min | `rl:create:{ip}` |
| Auth (login/register) | 5 req | 1 min | `rl:auth:{ip}` |
| Redirects | 100 req | 1 min | `rl:redirect:{ip}` |
| Analytics API | 30 req | 1 min | `rl:analytics:{userId}` |

Implementation: **Sliding window counter** in Redis using `MULTI/EXEC` with `INCR` + `EXPIRE`. Middleware-based, configurable per route group.

---

## 6. Background Jobs (BullMQ)

### Job: `record-click`

- **Trigger:** Enqueued on every successful redirect.
- **Payload:** `{ urlId, timestamp, referrer, userAgent, ip }`
- **Worker logic:** Parse user-agent (via `ua-parser-js`), hash IP, write `Click` row.
- **Config:** 3 retries, exponential backoff, concurrency 5, dead-letter queue after final failure.

### Job: `cleanup-expired`

- **Trigger:** Scheduled cron every 15 minutes via BullMQ repeatable job.
- **Logic:** Batch-delete URLs where `expiresAt < NOW()`. Invalidate Redis cache for each. Delete associated clicks.
- **Justification:** Prevents unbounded table growth. Also ensures expired URLs don't linger in cache.

> [!TIP]
> The redirect endpoint **does not wait** for the analytics job. It enqueues and immediately responds with the 302. If Redis/BullMQ is down, the redirect still succeeds — the analytics enqueue failure is logged but swallowed.

---

## 7. Short-Code Generation Strategy

```
Algorithm: NanoID with custom base58 alphabet
Length:    7 characters
Alphabet: 123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz
           (no 0, O, I, l — avoids ambiguity)
Space:    58^7 ≈ 2.2 trillion combinations
```

**Collision handling:**

1. Generate code.
2. Attempt `INSERT` with `UNIQUE` constraint.
3. On unique violation → retry with new code (max 3 attempts).
4. If all retries fail → return 500.

**Why not sequential/counter-based?**
- Sequential IDs are enumerable (security risk: scraping all URLs).
- Counter-based needs coordination (e.g., Snowflake) — unnecessary complexity at this scale.

**Custom aliases:**
- Validated: 3–30 chars, alphanumeric + hyphens, no leading/trailing hyphens.
- Reserved list: `api`, `auth`, `admin`, `health`, `static`, `_next`, etc.
- Stored in `shortCode` column (same uniqueness constraint).

---

## 8. Authentication Flow

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant DB

    Client->>API: POST /api/auth/login {email, password}
    API->>DB: Find user by email
    DB-->>API: User record
    API->>API: bcrypt.compare(password, hash)
    API->>DB: Create RefreshToken (hashed, 7d expiry)
    API-->>Client: { accessToken (15min) } + Set-Cookie: refreshToken (httpOnly, secure)

    Note over Client,API: Later, access token expires...

    Client->>API: POST /api/auth/refresh (cookie)
    API->>DB: Validate & rotate refresh token
    API-->>Client: New accessToken + new refresh cookie
```

- **Access token:** JWT, 15-min expiry, contains `{ userId, email }`.
- **Refresh token:** Opaque token, stored as SHA-256 hash in DB, 7-day expiry, single-use (rotation).
- **Password hashing:** bcrypt, cost factor 12.

---

## 9. Frontend Pages

| Route | Description |
|---|---|
| `/` | Landing page with anonymous URL shortener form |
| `/login` | Login form |
| `/register` | Registration form |
| `/dashboard` | Authenticated: list of user's URLs with stats |
| `/dashboard/[id]` | URL detail page with analytics charts |
| `/:shortCode` | Not a Next.js page — handled by Express via proxy/separate domain |

> [!NOTE]
> The frontend is intentionally minimal. The emphasis is on backend quality. The dashboard uses simple charts (e.g., `recharts`) for analytics visualization. Tailwind CSS keeps styling fast and consistent.

---

## 10. Development Phases

### Phase 1 — Foundation & Core Shortening *(MVP)*

**Goal:** Working URL shortener with redirects.

| # | Task | Details |
|---|---|---|
| 1.1 | **Project scaffold** | npm workspaces, TypeScript configs, ESLint, Prettier, directory structure |
| 1.2 | **Docker Compose** | PostgreSQL 16, Redis 7, API dev server (hot-reload via `tsx watch`) |
| 1.3 | **Prisma setup** | Schema for `User`, `Url` tables. Initial migration. Seed script. |
| 1.4 | **Express API skeleton** | App factory, middleware stack (cors, helmet, json parser, error handler), structured logging (pino) |
| 1.5 | **URL shortening endpoint** | `POST /api/urls` — validate with Zod, generate NanoID, store in DB |
| 1.6 | **Redirect endpoint** | `GET /:shortCode` — DB lookup, 302 redirect, 404 for missing codes |
| 1.7 | **Health check** | `GET /api/health` — verify DB + Redis connections |
| 1.8 | **Basic error handling** | Consistent JSON error responses, async error wrapper, input validation errors |

**Verification:** `curl` to create a short URL, then visit it in browser → redirected. Health check returns 200.

---

### Phase 2 — Authentication & URL Management

**Goal:** Users can register, log in, and manage their URLs.

| # | Task | Details |
|---|---|---|
| 2.1 | **Auth endpoints** | Register, login, refresh, logout, me |
| 2.2 | **Auth middleware** | JWT verification, attach `req.user`, protect routes |
| 2.3 | **RefreshToken model** | Prisma migration, token rotation logic |
| 2.4 | **URL ownership** | Associate URLs with authenticated users. Anonymous URLs have null `userId`. |
| 2.5 | **URL CRUD** | List (paginated), get detail, delete (owner only), update expiration |
| 2.6 | **Input validation** | Zod schemas for all endpoints. URL format validation (protocol, domain checks). |

**Verification:** Register → login → create URL → list URLs → delete URL. Confirm non-owners cannot delete others' URLs.

---

### Phase 3 — Custom Aliases & Expiration

**Goal:** Users can choose aliases; URLs can expire.

| # | Task | Details |
|---|---|---|
| 3.1 | **Custom alias support** | Accept optional `alias` in `POST /api/urls`. Validate format, check reserved list. |
| 3.2 | **Alias collision handling** | Return 409 Conflict if alias already taken. |
| 3.3 | **Expiration** | Accept optional `expiresAt` in creation. Reject redirects to expired URLs (410 Gone). |
| 3.4 | **Update expiration** | `PATCH /api/urls/:id` — extend or set expiration. |

**Verification:** Create URL with custom alias → redirect works. Create URL with expiry in past → 410. Attempt duplicate alias → 409.

---

### Phase 4 — Redis Caching

**Goal:** Redirect latency drops measurably for cached URLs.

| # | Task | Details |
|---|---|---|
| 4.1 | **Redis client setup** | `ioredis` connection, health check integration, graceful disconnect |
| 4.2 | **Cache-aside on redirect** | Check Redis → fallback to DB → populate cache. TTL 1 hour. |
| 4.3 | **Cache invalidation** | On URL delete: `DEL url:{shortCode}`. On expiration: same. |
| 4.4 | **Cache miss logging** | Track hit/miss ratio via structured logs for performance evaluation |
| 4.5 | **Graceful degradation** | If Redis is down, redirect still works (DB-only path). Log warning. |

**Verification:** First redirect: cache miss (check logs). Second redirect: cache hit, faster. Delete URL → next redirect returns 404 (not stale cached response).

---

### Phase 5 — Rate Limiting

**Goal:** Protect endpoints from abuse.

| # | Task | Details |
|---|---|---|
| 5.1 | **Rate limit middleware** | Generic sliding-window counter using Redis `INCR` + `EXPIRE` |
| 5.2 | **Per-route configuration** | Different limits for creation, auth, redirects, analytics |
| 5.3 | **Response headers** | `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset` |
| 5.4 | **429 responses** | Consistent error format with retry-after |
| 5.5 | **Graceful degradation** | If Redis down, allow requests through (fail-open) with warning log |

**Verification:** Hit URL creation 11 times in 1 minute → 10 succeed, 11th gets 429. Wait 1 minute → requests allowed again.

---

### Phase 6 — Analytics & Background Processing

**Goal:** Click data recorded asynchronously without slowing redirects.

| # | Task | Details |
|---|---|---|
| 6.1 | **BullMQ setup** | Queue definition, worker entrypoint, connection config |
| 6.2 | **Click model** | Prisma migration for `Click` table with indexes |
| 6.3 | **Enqueue on redirect** | After sending 302, enqueue `record-click` job with request metadata |
| 6.4 | **Worker: record-click** | Parse UA, hash IP, insert `Click` row. 3 retries, exponential backoff. |
| 6.5 | **Analytics endpoints** | Summary (total clicks, unique visitors). Detail (time series, top referrers, devices, browsers). |
| 6.6 | **Cleanup job** | Repeatable BullMQ cron: delete expired URLs + invalidate cache every 15 min |
| 6.7 | **Dead-letter queue** | Failed jobs after max retries move to DLQ for inspection |

**Verification:** Create URL → visit it 5 times → check analytics endpoint → see 5 clicks with metadata. Kill worker → redirects still work → restart worker → backlog processed.

---

### Phase 7 — Frontend

**Goal:** Functional UI for shortening, auth, and analytics dashboard.

| # | Task | Details |
|---|---|---|
| 7.1 | **Next.js scaffold** | App router, TypeScript, Tailwind, layout with nav |
| 7.2 | **Landing page** | URL shortening form (works for anonymous users) |
| 7.3 | **Auth pages** | Login, register forms with validation feedback |
| 7.4 | **Dashboard** | Paginated URL list with click counts, copy-to-clipboard, delete |
| 7.5 | **Analytics page** | Charts: clicks over time (line), top referrers (bar), device/browser breakdown (pie) |
| 7.6 | **API client** | Typed fetch wrapper with token refresh, error handling |
| 7.7 | **Auth context** | React context for auth state, protected route wrapper |

**Verification:** Full user journey in browser: register → login → shorten URL → see in dashboard → visit short URL → see click in analytics.

---

### Phase 8 — Testing

**Goal:** Meaningful test coverage for critical paths.

| # | Task | Details |
|---|---|---|
| 8.1 | **Test infrastructure** | Vitest config, test database (Docker), setup/teardown helpers, `.env.test` |
| 8.2 | **Unit tests** | Short-code generation (uniqueness, format), URL validation, alias validation, expiration logic, rate limit math |
| 8.3 | **Integration tests** | Full API endpoint tests via Supertest: create, redirect, 404, 410, auth flow, CRUD, rate limiting |
| 8.4 | **Auth tests** | Register, login, token refresh, logout, protected route access, expired token handling |
| 8.5 | **Cache tests** | Verify cache population, hit, invalidation on delete, graceful degradation |
| 8.6 | **Analytics tests** | Verify click recording (async), analytics endpoint data correctness |
| 8.7 | **Edge cases** | Concurrent alias creation (race condition), expired URL redirect, malicious URL rejection |

**Verification:** `npm test` passes. Coverage report shows critical paths covered.

---

### Phase 9 — Docker & CI/CD

**Goal:** Reproducible builds and automated quality gates.

| # | Task | Details |
|---|---|---|
| 9.1 | **Production Dockerfiles** | Multi-stage builds (builder → runner). API, Worker, Web as separate images. |
| 9.2 | **Docker Compose (prod profile)** | Full stack: PG, Redis, API, Worker, Web. Named volumes for data persistence. |
| 9.3 | **Environment config** | `.env.example` with all vars documented. Validate env at startup (Zod). |
| 9.4 | **Database migrations** | Run `prisma migrate deploy` on container start (or init container). |
| 9.5 | **GitHub Actions CI** | Lint → Type check → Build → Test (with PG + Redis services). On push to `main` and PRs. |
| 9.6 | **Health checks** | Docker health checks for API container. Compose `depends_on` with conditions. |

**Verification:** `docker compose up` from clean state → full stack running. Push to GitHub → CI passes green.

---

### Phase 10 — Performance & Documentation

**Goal:** Prove the system performs well and document design decisions.

| # | Task | Details |
|---|---|---|
| 10.1 | **Benchmark setup** | Use `autocannon` or `k6` for load testing redirect endpoint |
| 10.2 | **Redirect latency** | Measure p50/p95/p99 with cache warm vs. cold. Target: p99 < 50ms (cached). |
| 10.3 | **Throughput test** | Sustained load at 1000 req/s for 60s. Identify bottlenecks. |
| 10.4 | **Cache effectiveness** | Measure DB query reduction under load. Compare latency with/without Redis. |
| 10.5 | **System design doc** | Document architecture, scaling approaches (read replicas, cache sharding, CDN, horizontal API scaling), trade-offs. |
| 10.6 | **README** | Setup instructions, architecture diagram, API reference, development guide. |

**Verification:** Benchmark results documented. README enables new developer to run the project in under 5 minutes.

---

## 11. Technical Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| **NanoID collisions** | Duplicate short codes | DB unique constraint + 3-retry loop. At 1M URLs, collision probability is ~10⁻⁷ per generation. |
| **Redis failure** | Cache + rate limiting + queue down | Graceful degradation: redirects fall back to DB, rate limiting fails open, analytics jobs queue when Redis recovers (if using persistent Redis). |
| **Slow analytics writes** | Backpressure on queue | BullMQ concurrency limit, batch inserts if volume grows, dead-letter queue for inspection. |
| **JWT secret leak** | Full auth compromise | Rotate secrets via env vars, short access token TTL (15 min), refresh token rotation. |
| **Expired URL race** | Serve expired URL between expiry and cleanup | Check `expiresAt` on every redirect (not just cleanup job). Cache TTL ≤ remaining URL lifetime. |
| **Custom alias squatting** | Users claim common words | Reserved word list, minimum length (3 chars), rate limit on creation. |

---

## 12. Dependency Summary

### Backend (`apps/api`)

| Package | Purpose |
|---|---|
| `express` | HTTP framework |
| `prisma` / `@prisma/client` | ORM + migrations |
| `ioredis` | Redis client |
| `bullmq` | Job queue |
| `nanoid` | Short-code generation |
| `zod` | Input validation |
| `bcrypt` | Password hashing |
| `jsonwebtoken` | JWT signing/verification |
| `helmet` | Security headers |
| `cors` | CORS configuration |
| `pino` / `pino-http` | Structured logging |
| `ua-parser-js` | User-agent parsing |
| `tsx` | TypeScript execution (dev) |
| `vitest` | Testing |
| `supertest` | HTTP assertion testing |

### Frontend (`apps/web`)

| Package | Purpose |
|---|---|
| `next` | React framework |
| `tailwindcss` | Styling |
| `recharts` | Analytics charts |
| `zod` | Form validation (shared schemas) |

---

## 13. Environment Variables

```env
# Database
DATABASE_URL=postgresql://user:pass@localhost:5432/urlshortener

# Redis
REDIS_URL=redis://localhost:6379

# Auth
JWT_ACCESS_SECRET=<random-64-chars>
JWT_REFRESH_SECRET=<random-64-chars>
ACCESS_TOKEN_EXPIRY=15m
REFRESH_TOKEN_EXPIRY=7d
BCRYPT_ROUNDS=12

# App
API_PORT=3001
WEB_PORT=3000
BASE_URL=http://localhost:3001
CORS_ORIGIN=http://localhost:3000

# Rate Limiting
RATE_LIMIT_CREATE_MAX=10
RATE_LIMIT_CREATE_WINDOW=60

# Node
NODE_ENV=development
LOG_LEVEL=debug
```

---

## Phase Dependency Graph

```mermaid
graph LR
    P1["Phase 1<br/>Core Shortening"]
    P2["Phase 2<br/>Authentication"]
    P3["Phase 3<br/>Aliases & Expiry"]
    P4["Phase 4<br/>Redis Caching"]
    P5["Phase 5<br/>Rate Limiting"]
    P6["Phase 6<br/>Analytics & Jobs"]
    P7["Phase 7<br/>Frontend"]
    P8["Phase 8<br/>Testing"]
    P9["Phase 9<br/>Docker & CI/CD"]
    P10["Phase 10<br/>Perf & Docs"]

    P1 --> P2
    P1 --> P4
    P2 --> P3
    P4 --> P5
    P1 --> P6
    P2 --> P7
    P6 --> P7
    P3 --> P8
    P5 --> P8
    P6 --> P8
    P8 --> P9
    P9 --> P10
```

> Phases 2, 4, and 6 can progress in parallel after Phase 1 is complete. Phase 7 depends on auth and analytics. Phase 8 spans everything before it. Phase 9 and 10 are final.

---

> [!IMPORTANT]
> **This plan is ready for review.** No code will be written until you approve. Let me know if you'd like to adjust scope, reorder phases, change any technical decisions, or dive deeper into any section.
