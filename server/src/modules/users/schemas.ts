import { z } from "zod";

export const HANDLE_MAX_LENGTH = 64;

const handleSchema = z
  .string()
  .trim()
  .min(1, "Handle is required")
  .max(HANDLE_MAX_LENGTH, `Handle must be at most ${HANDLE_MAX_LENGTH} characters`)
  .regex(/^[A-Za-z0-9_.-]+$/, "Enter a valid Codeforces handle");

export const challengeSchema = z.object({
  handle: handleSchema,
});

export const updateTeamPreferenceSchema = z.object({
  lookingForTeam: z.boolean(),
});

export type ChallengeInput = z.infer<typeof challengeSchema>;
export type UpdateTeamPreferenceInput = z.infer<typeof updateTeamPreferenceSchema>;
