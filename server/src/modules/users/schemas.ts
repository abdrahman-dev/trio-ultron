import { z } from "zod";
import { DISPLAY_NAME_MAX_LENGTH } from "../auth/schemas.js";

export const HANDLE_MAX_LENGTH = 64;

const handleSchema = z
  .string()
  .trim()
  .min(1, "Handle is required")
  .max(HANDLE_MAX_LENGTH, `Handle must be at most ${HANDLE_MAX_LENGTH} characters`)
  .regex(/^[A-Za-z0-9_.-]+$/, "Enter a valid Codeforces handle");

const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Display name is required")
  .max(
    DISPLAY_NAME_MAX_LENGTH,
    `Display name must be at most ${DISPLAY_NAME_MAX_LENGTH} characters`,
  )
  .refine((value) => !/\p{Cc}/u.test(value), "Display name must not contain control characters");

export const challengeSchema = z.object({
  handle: handleSchema,
});

export const updateProfileSchema = z
  .object({
    displayName: displayNameSchema.optional(),
    lookingForTeam: z.boolean().optional(),
  })
  .strict()
  .refine(
    (value) => value.displayName !== undefined || value.lookingForTeam !== undefined,
    "Provide at least one profile field to update",
  );

export type ChallengeInput = z.infer<typeof challengeSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
