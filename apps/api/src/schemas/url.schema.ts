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

export type CreateUrlInput = z.infer<typeof createUrlSchema>;
