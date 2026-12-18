import { z } from "zod";

/**
 * Runtime validation of untrusted Codeforces responses (SECURITY.md SEC-5.4).
 * Only the fields Trio uses are declared; Zod strips everything else.
 * Fields marked optional in CODEFORCES_API_GUIDE.md stay optional until the
 * Day 1 probe confirms their presence.
 */

export const cfEnvelopeSchema = z.object({
  status: z.enum(["OK", "FAILED"]),
  comment: z.string().optional(),
  result: z.unknown().optional(),
});

export const cfUserSchema = z.object({
  handle: z.string().min(1).max(64),
  rating: z.number().int().optional(),
  maxRating: z.number().int().optional(),
  rank: z.string().max(64).optional(),
  maxRank: z.string().max(64).optional(),
  registrationTimeSeconds: z.number().int().nonnegative().optional(),
});

export const cfUserInfoResultSchema = z.array(cfUserSchema).min(1).max(100);

export const cfProblemSchema = z.object({
  contestId: z.number().int().positive().optional(),
  index: z.string().min(1).max(16),
  name: z.string().min(1).max(256),
  rating: z.number().int().optional(),
  tags: z.array(z.string().max(64)).max(32).default([]),
});

export const cfSubmissionSchema = z.object({
  id: z.number().int().positive(),
  creationTimeSeconds: z.number().int().nonnegative(),
  problem: cfProblemSchema,
  programmingLanguage: z.string().max(64),
  verdict: z.string().max(64).optional(),
});

export const cfUserStatusResultSchema = z.array(cfSubmissionSchema).max(10000);

export const cfRatingChangeSchema = z.object({
  contestId: z.number().int().positive(),
  contestName: z.string().min(1).max(200),
  handle: z.string().min(1).max(64),
  rank: z.number().int().positive(),
  ratingUpdateTimeSeconds: z.number().int().nonnegative(),
  oldRating: z.number().int().nonnegative(),
  newRating: z.number().int().nonnegative(),
});

export const cfUserRatingResultSchema = z.array(cfRatingChangeSchema).max(2000);

export const cfProblemsetResultSchema = z.object({
  problems: z.array(cfProblemSchema).max(100000),
  problemStatistics: z
    .array(
      z.object({
        contestId: z.number().int().positive().optional(),
        index: z.string().min(1).max(16),
        solvedCount: z.number().int().nonnegative(),
      }),
    )
    .max(100000),
});

export type CFUser = z.infer<typeof cfUserSchema>;
export type CFProblem = z.infer<typeof cfProblemSchema>;
export type CFSubmission = z.infer<typeof cfSubmissionSchema>;
export type CFProblemsetResult = z.infer<typeof cfProblemsetResultSchema>;
