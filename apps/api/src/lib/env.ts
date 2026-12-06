// Loaded here (not only in the entrypoints) so env is populated no matter which module imports this first.
import "dotenv/config";
import { z } from "zod";

const envSchema = z
    .object({
        NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
        LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).optional(),

        PORT: z.coerce.number().int().positive().default(3001),
        // Number of reverse proxies in front of the API (0 when exposed directly).
        TRUST_PROXY: z.coerce.number().int().min(0).default(0),

        DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
        REDIS_URL: z.string().min(1).default("redis://localhost:6379"),

        JWT_ACCESS_SECRET: z.string().min(1, "JWT_ACCESS_SECRET is required"),
        ACCESS_TOKEN_EXPIRY: z.string().min(1).default("15m"),
        // Milliseconds
        REFRESH_TOKEN_EXPIRY: z.coerce.number().int().positive().default(604800000),
        BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(20).default(12),
        // Empty string counts as unset
        COOKIE_SECRET: z
            .string()
            .optional()
            .transform((v) => v || undefined),
        IP_HASH_SECRET: z.string().min(1, "IP_HASH_SECRET is required"),

        BASE_URL: z
            .string()
            .url()
            .default("http://localhost:3001")
            .transform((url) => url.replace(/\/+$/, "")),
        CORS_ORIGIN: z.string().url().default("http://localhost:3000"),

        RATE_LIMIT_CREATE_MAX: z.coerce.number().int().positive().default(10),
        RATE_LIMIT_CREATE_WINDOW: z.coerce.number().int().positive().default(60),
    })
    .refine((e) => e.NODE_ENV !== "production" || !!e.COOKIE_SECRET, {
        message: "COOKIE_SECRET is required in production",
        path: ["COOKIE_SECRET"],
    });

export type Env = z.infer<typeof envSchema>;

function validateEnv(): Env {
    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
        const issues = parsed.error.issues
            .map((i) => `  - ${i.path.join(".") || "env"}: ${i.message}`)
            .join("\n");
        console.error(`Invalid environment variables:\n${issues}`);
        process.exit(1);
    }
    return parsed.data;
}

export const env = validateEnv();
export const isProduction = env.NODE_ENV === "production";
