import { z } from "zod";

export const analyticsUserParamsSchema = z.object({
  id: z.uuid("User id must be a valid id"),
});

export const analyticsActivityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

export type AnalyticsActivityQueryInput = z.infer<typeof analyticsActivityQuerySchema>;
