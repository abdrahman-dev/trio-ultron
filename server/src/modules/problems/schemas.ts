import { z } from "zod";

const pageSchema = z.coerce.number().int().min(1).max(1000).default(1);
const pageSizeSchema = z.coerce.number().int().min(1).max(100).default(20);
const ratingSchema = z.coerce.number().int().min(0).max(10000);

const tagsSchema = z.preprocess(
  (value) => {
    if (value === undefined) {
      return undefined;
    }
    const values = Array.isArray(value) ? value : [value];
    return values.flatMap((item) => (typeof item === "string" ? item.split(",") : item));
  },
  z
    .array(z.string().trim().min(1, "Tag must not be empty").max(64))
    .max(32)
    .transform((tags) => [...new Set(tags)])
    .optional(),
);

export const problemListQuerySchema = z
  .object({
    search: z.string().trim().max(200).optional(),
    tags: tagsSchema,
    ratingMin: ratingSchema.optional(),
    ratingMax: ratingSchema.optional(),
    page: pageSchema,
    pageSize: pageSizeSchema,
  })
  .strict()
  .refine(
    ({ ratingMin, ratingMax }) =>
      ratingMin === undefined || ratingMax === undefined || ratingMin <= ratingMax,
    { message: "ratingMin must be less than or equal to ratingMax" },
  );

export const recommendationQuerySchema = z
  .object({ limit: z.coerce.number().int().min(1).max(20).default(5) })
  .strict();

export const problemIdParamsSchema = z.object({
  id: z.uuid("Problem id must be a valid id"),
});

export type ProblemListQueryInput = z.infer<typeof problemListQuerySchema>;
export type RecommendationQueryInput = z.infer<typeof recommendationQuerySchema>;
