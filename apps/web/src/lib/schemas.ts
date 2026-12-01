import { z } from "zod";

export const createUrlSchema = z.object({
    originalUrl: z
        .string()
        .trim()
        .min(1, "URL is required")
        .url("Must be a valid URL")
        .refine(
            (val) => val.startsWith("http://") || val.startsWith("https://"),
            "URL must use http or https protocol",
        ),

    alias: z
        .string()
        .trim()
        .min(3, "Alias must be at least 3 characters long")
        .max(20, "Alias must be at most 20 characters long")
        .regex(
            /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/,
            "Alias must be alphanumeric (hyphens allowed, not at start/end)",
        )
        .optional(),

    expiresAt: z
        .string()
        .datetime({ message: "Must be a valid ISO 8601 datetime" })
        .refine(
            (val) => new Date(val).getTime() > Date.now(),
            "Expiry must be in the future",
        )
        .optional(),
});

export type CreateUrlInput = z.infer<typeof createUrlSchema>;

export const loginSchema = z.object({
    email: z.string().trim().email("Invalid email address"),
    password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
    .object({
        email: z.string().trim().email("Invalid email address"),
        password: z
            .string()
            .min(8, "Password must be at least 8 characters long")
            .max(128, "Password must be less than 128 characters long"),
        confirmPassword: z.string().min(1, "Please confirm your password"),
    })
    .refine((data) => data.password === data.confirmPassword, {
        message: "Passwords do not match",
        path: ["confirmPassword"],
    });

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
