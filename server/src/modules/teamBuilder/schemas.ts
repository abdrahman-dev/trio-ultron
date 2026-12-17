import { z } from "zod";

export const teamScoreSchema = z.object({
  memberIds: z
    .tuple([
      z.uuid("Member id must be a valid id"),
      z.uuid("Member id must be a valid id"),
      z.uuid("Member id must be a valid id"),
    ])
    .refine((ids) => new Set(ids).size === ids.length, "Team member ids must be unique"),
});

export type TeamScoreInput = z.infer<typeof teamScoreSchema>;
