import { z } from "zod";

export const analyticsUserParamsSchema = z.object({
  id: z.uuid("User id must be a valid id"),
});
