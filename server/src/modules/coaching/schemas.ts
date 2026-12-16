import { z } from "zod";

export const GROUP_NAME_MAX_LENGTH = 100;
export const GROUP_DESCRIPTION_MAX_LENGTH = 500;

const groupNameSchema = z
  .string()
  .trim()
  .min(1, "Group name is required")
  .max(GROUP_NAME_MAX_LENGTH, `Group name must be at most ${GROUP_NAME_MAX_LENGTH} characters`);

const groupDescriptionSchema = z
  .string()
  .trim()
  .max(
    GROUP_DESCRIPTION_MAX_LENGTH,
    `Description must be at most ${GROUP_DESCRIPTION_MAX_LENGTH} characters`,
  )
  .refine(
    (value) => !/[\u0000-\u001F\u007F]/.test(value),
    "Description must not contain control characters",
  );

const memberEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .pipe(z.email("Enter a valid email address"));

export const createGroupSchema = z.object({
  name: groupNameSchema,
  description: groupDescriptionSchema.optional(),
});

export const addMemberSchema = z.object({
  email: memberEmailSchema,
});

export const groupIdParamsSchema = z.object({
  id: z.uuid("Group id must be a valid id"),
});

export const groupMemberParamsSchema = z.object({
  id: z.uuid("Group id must be a valid id"),
  userId: z.uuid("Member id must be a valid id"),
});

export const planIdParamsSchema = z.object({
  id: z.uuid("Plan id must be a valid id"),
});

export const PLAN_TITLE_MAX_LENGTH = 150;
export const PLAN_DESCRIPTION_MAX_LENGTH = 1000;
export const MAX_TASKS_PER_ASSIGNMENT = 100;

export const createPlanSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Plan title is required")
    .max(PLAN_TITLE_MAX_LENGTH, `Plan title must be at most ${PLAN_TITLE_MAX_LENGTH} characters`),
  description: z
    .string()
    .trim()
    .max(
      PLAN_DESCRIPTION_MAX_LENGTH,
      `Description must be at most ${PLAN_DESCRIPTION_MAX_LENGTH} characters`,
    )
    .refine(
      (value) => !/[\u0000-\u001F\u007F]/.test(value),
      "Description must not contain control characters",
    )
    .optional(),
  deadline: z.iso.datetime({ offset: true }).optional(),
});

export const assignTasksSchema = z.object({
  problemIds: z
    .array(z.uuid("Problem id must be a valid id"))
    .min(1, "Pick at least one problem")
    .max(MAX_TASKS_PER_ASSIGNMENT, `Assign at most ${MAX_TASKS_PER_ASSIGNMENT} problems at once`)
    .refine((ids) => new Set(ids).size === ids.length, "Problem ids must be unique"),
  assignedToUserId: z.uuid("Assignee id must be a valid id").nullable(),
});

export type CreateGroupInput = z.infer<typeof createGroupSchema>;
export type AddMemberInput = z.infer<typeof addMemberSchema>;
export type CreatePlanInput = z.infer<typeof createPlanSchema>;
export type AssignTasksInput = z.infer<typeof assignTasksSchema>;
