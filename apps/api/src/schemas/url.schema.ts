import { z } from "zod";

export const createUrlSchema = z.object({
  originalUrl: z
    .string()
    .trim()
    .url("Must be a valid URL")
    .refine(
      (val) => val.startsWith("http://") || val.startsWith("https://"),
      "URL must use http or https protocol"
    ),
});

export const listUrlQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(10)
})

export const updateUrlSchema = z.object({
  expiresAt: z.string().datetime().nullable().optional()
})

export type CreateUrlInput = z.infer<typeof createUrlSchema>;
