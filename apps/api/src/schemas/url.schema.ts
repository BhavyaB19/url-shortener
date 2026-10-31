import { z } from "zod";
import { isReservedAlias } from "../utils/reservedAliases.js";

export const createUrlSchema = z.object({

  originalUrl: z
    .string()
    .trim()
    .url("Must be a valid URL")
    .refine(
      (val) => val.startsWith("http://") || val.startsWith("https://"),
      "URL must use http or https protocol"
    ),
    
  alias: z
    .string()
    .trim()
    .min(3, 'Alias must be at least 3 characters long')
    .max(20, 'Alias must be at most 20 characters long')
    .regex(/^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/, 'Alias must be alphanumeric (hyphens allowed but not at start/end)')
    .refine((val) => !isReservedAlias(val), "This alias is reserved and cannot be used"
    )
    .optional(),
    
  expiresAt: z
    .string()
    .datetime({ message: "Must be a valid ISO 8601 datetime"})
    .refine((val) => new Date(val).getTime() > Date.now(), "Expiry must be in the future")
    .optional()
});

export const listUrlQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(50).default(10)
})

export const analyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7)
})

export const updateUrlSchema = z.object({
  expiresAt: z.string().datetime().nullable().optional()
})

export type CreateUrlInput = z.infer<typeof createUrlSchema>;
