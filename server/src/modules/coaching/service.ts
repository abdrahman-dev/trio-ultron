import { prisma } from "../../database/index.js";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../common/errors/index.js";
import type {
  GroupMember,
  GroupRole,
  TrainingPlan,
  TrainingTask,
  User,
} from "../../generated/prisma/client.js";
import { toProblemDto, type ProblemDto } from "../problems/service.js";
import type {
  AddMemberInput,
  AssignTasksInput,
  CreateGroupInput,
  CreatePlanInput,
} from "./schemas.js";

export interface GroupSummaryDto {
  id: string;
  name: string;
  description: string | null;
  role: GroupRole;
  memberCount: number;
  createdAt: string;
}

export type GroupMemberDto =
  | { id: string; displayName: string; verified: false }
  | {
      id: string;
      displayName: string;
      verified: true;
      role: GroupRole;
      joinedAt: string;
      cfHandle: string | null;
      cfRating: number | null;
      cfMaxRating: number | null;
      cfRank: string | null;
      lastSyncedAt: string | null;
    };

export interface GroupDetailsDto extends GroupSummaryDto {
  members?: GroupMemberDto[];
}

type MemberWithUser = GroupMember & { user: User };

function toMemberDto(member: MemberWithUser): GroupMemberDto {
  const { user } = member;

  // SEC-3.7: unverified members expose only id, displayName, and verified: false.
  if (!user.cfVerifiedAt) {
    return { id: user.id, displayName: user.displayName, verified: false };
  }

  return {
    id: user.id,
    displayName: user.displayName,
    verified: true,
    role: member.role,
    joinedAt: member.joinedAt.toISOString(),
    cfHandle: user.cfHandle,
    cfRating: user.cfRating,
    cfMaxRating: user.cfMaxRating,
    cfRank: user.cfRank,
    lastSyncedAt: user.lastSyncedAt ? user.lastSyncedAt.toISOString() : null,
  };
}

async function findMembership(groupId: string, userId: string) {
  return prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId } },
  });
}

async function requireMembership(groupId: string, userId: string) {
  const membership = await findMembership(groupId, userId);

  if (!membership) {
    // SEC-3.3: out-of-scope groups are indistinguishable from nonexistent ones.
    throw new NotFoundError("Group not found");
  }

  return membership;
}

async function requireOwner(groupId: string, actorId: string): Promise<void> {
  const group = await prisma.trainingGroup.findUnique({
    where: { id: groupId },
    select: { ownerId: true },
  });

  if (!group) {
    throw new NotFoundError("Group not found");
  }

  if (group.ownerId !== actorId) {
    throw new ForbiddenError("Only the group owner can do that");
  }
}

export async function requireGroupOwner(actorId: string, groupId: string): Promise<void> {
  await requireMembership(groupId, actorId);
  await requireOwner(groupId, actorId);
}

export async function createGroup(
  ownerId: string,
  input: CreateGroupInput,
): Promise<GroupSummaryDto> {
  const group = await prisma.trainingGroup.create({
    data: {
      name: input.name,
      description: input.description ?? null,
      ownerId,
      members: { create: { userId: ownerId, role: "COACH" } },
    },
  });

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    role: "COACH",
    memberCount: 1,
    createdAt: group.createdAt.toISOString(),
  };
}

export async function listGroups(userId: string): Promise<GroupSummaryDto[]> {
  const memberships = await prisma.groupMember.findMany({
    where: { userId },
    include: { group: { include: { _count: { select: { members: true } } } } },
    orderBy: { joinedAt: "asc" },
  });

  return memberships.map((membership) => ({
    id: membership.group.id,
    name: membership.group.name,
    description: membership.group.description,
    role: membership.role,
    memberCount: membership.group._count.members,
    createdAt: membership.group.createdAt.toISOString(),
  }));
}

export async function getGroupDetails(
  actorId: string,
  groupId: string,
): Promise<GroupDetailsDto> {
  const membership = await requireMembership(groupId, actorId);
  const group = await prisma.trainingGroup.findUnique({
    where: { id: groupId },
    include: {
      _count: { select: { members: true } },
      members: {
        include: { user: true },
        orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
      },
    },
  });

  if (!group) {
    throw new NotFoundError("Group not found");
  }

  const details: GroupDetailsDto = {
    id: group.id,
    name: group.name,
    description: group.description,
    role: membership.role,
    memberCount: group._count.members,
    createdAt: group.createdAt.toISOString(),
  };

  // The members table is part of the coach workspace, so students do not receive it.
  if (membership.role === "COACH") {
    details.members = group.members.map(toMemberDto);
  }

  return details;
}

export async function addMemberToGroup(
  actorId: string,
  groupId: string,
  input: AddMemberInput,
): Promise<GroupMemberDto> {
  await requireMembership(groupId, actorId);
  await requireOwner(groupId, actorId);

  const target = await prisma.user.findUnique({ where: { email: input.email } });

  if (!target) {
    throw new NotFoundError("No registered user with that email");
  }

  if (await findMembership(groupId, target.id)) {
    throw new ConflictError("That user is already a member of this group");
  }

  try {
    const member = await prisma.groupMember.create({
      data: { groupId, userId: target.id, role: "STUDENT" },
      include: { user: true },
    });
    return toMemberDto(member);
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      (error as { code?: unknown }).code === "P2002"
    ) {
      throw new ConflictError("That user is already a member of this group");
    }
    throw error;
  }
}

export async function removeMemberFromGroup(
  actorId: string,
  groupId: string,
  targetUserId: string,
): Promise<{ removed: true }> {
  await requireMembership(groupId, actorId);
  await requireOwner(groupId, actorId);

  const group = await prisma.trainingGroup.findUnique({
    where: { id: groupId },
    select: { ownerId: true },
  });

  if (!group) {
    throw new NotFoundError("Group not found");
  }

  if (targetUserId === group.ownerId) {
    throw new ConflictError("The group owner cannot be removed");
  }

  const deleted = await prisma.groupMember.deleteMany({
    where: { groupId, userId: targetUserId },
  });

  if (deleted.count === 0) {
    throw new NotFoundError("Member not found");
  }

  return { removed: true };
}

export interface PlanSummaryDto {
  id: string;
  groupId: string;
  title: string;
  description: string | null;
  deadline: string | null;
  createdAt: string;
  taskCount: number;
}

export interface TaskSummaryDto {
  id: string;
  planId: string;
  problemId: string;
  assignedToUserId: string | null;
  createdAt: string;
}

export type TaskStudentStatus = "SOLVED" | "PENDING" | "OVERDUE";
export type PlanStatus = "PENDING" | "OVERDUE" | "COMPLETED";

export interface PlanProgressDto {
  planStatus: PlanStatus;
  groupProgress: number | null;
  tasks: {
    taskId: string;
    problemId: string;
    problem: ProblemDto;
    assignedToUserId: string | null;
    students: { userId: string; status: TaskStudentStatus }[];
  }[];
}

export interface StudentPlanDetailsDto {
  planStatus: PlanStatus;
  tasks: {
    taskId: string;
    problem: ProblemDto;
    status: TaskStudentStatus;
  }[];
}

function toPlanDto(plan: TrainingPlan & { _count: { tasks: number } }): PlanSummaryDto {
  return {
    id: plan.id,
    groupId: plan.groupId,
    title: plan.title,
    description: plan.description,
    deadline: plan.deadline ? plan.deadline.toISOString() : null,
    createdAt: plan.createdAt.toISOString(),
    taskCount: plan._count.tasks,
  };
}

function toTaskDto(task: TrainingTask): TaskSummaryDto {
  return {
    id: task.id,
    planId: task.planId,
    problemId: task.problemId,
    assignedToUserId: task.assignedToId,
    createdAt: task.createdAt.toISOString(),
  };
}

async function requirePlan(planId: string): Promise<TrainingPlan> {
  const plan = await prisma.trainingPlan.findUnique({ where: { id: planId } });

  if (!plan) {
    throw new NotFoundError("Plan not found");
  }

  return plan;
}

export async function createTrainingPlan(
  actorId: string,
  groupId: string,
  input: CreatePlanInput,
): Promise<PlanSummaryDto> {
  await requireMembership(groupId, actorId);
  await requireOwner(groupId, actorId);

  const plan = await prisma.trainingPlan.create({
    data: {
      groupId,
      createdById: actorId,
      title: input.title,
      description: input.description ?? null,
      deadline: input.deadline ? new Date(input.deadline) : null,
    },
    include: { _count: { select: { tasks: true } } },
  });

  return toPlanDto(plan);
}

export async function listTrainingPlans(
  actorId: string,
  groupId: string,
): Promise<PlanSummaryDto[]> {
  await requireMembership(groupId, actorId);

  const plans = await prisma.trainingPlan.findMany({
    where: { groupId },
    include: { _count: { select: { tasks: true } } },
    orderBy: { createdAt: "desc" },
  });

  return plans.map(toPlanDto);
}

export async function assignPlanTasks(
  actorId: string,
  planId: string,
  input: AssignTasksInput,
): Promise<TaskSummaryDto[]> {
  const plan = await requirePlan(planId);
  await requireMembership(plan.groupId, actorId);
  await requireOwner(plan.groupId, actorId);

  if (input.assignedToUserId !== null) {
    const assignee = await findMembership(plan.groupId, input.assignedToUserId);

    if (!assignee || assignee.role !== "STUDENT") {
      throw new AppError(
        400,
        "INVALID_ASSIGNEE",
        "Tasks can only be assigned to a student member of this group",
      );
    }
  }

  const problems = await prisma.problem.findMany({
    where: { id: { in: input.problemIds } },
    select: { id: true },
  });

  if (problems.length !== input.problemIds.length) {
    throw new AppError(400, "INVALID_PROBLEM", "One or more problems do not exist");
  }

  const created = await prisma.$transaction(
    input.problemIds.map((problemId) =>
      prisma.trainingTask.create({
        data: { planId, problemId, assignedToId: input.assignedToUserId },
      }),
    ),
  );

  return created.map(toTaskDto);
}

export async function getPlanProgress(
  actorId: string,
  planId: string,
  now = new Date(),
): Promise<PlanProgressDto> {
  const plan = await prisma.trainingPlan.findUnique({
    where: { id: planId },
    include: {
      group: {
        select: {
          ownerId: true,
          members: {
            where: { role: "STUDENT" },
            select: { userId: true },
            orderBy: { joinedAt: "asc" },
          },
        },
      },
      tasks: { include: { problem: true }, orderBy: { createdAt: "asc" } },
    },
  });

  if (!plan) {
    throw new NotFoundError("Plan not found");
  }

  if (!(await findMembership(plan.groupId, actorId))) {
    throw new NotFoundError("Plan not found");
  }

  if (plan.group.ownerId !== actorId) {
    throw new ForbiddenError("Only the group owner can view plan progress");
  }

  const studentIds = plan.group.members.map((member) => member.userId);
  const assignedUserIds = plan.tasks.flatMap((task) =>
    task.assignedToId ? [task.assignedToId] : [],
  );
  const relevantUserIds = [...new Set([...studentIds, ...assignedUserIds])];
  const problemIds = [...new Set(plan.tasks.map((task) => task.problemId))];

  const acSubmissions = await prisma.submission.findMany({
    where: {
      userId: { in: relevantUserIds },
      problemId: { in: problemIds },
      verdict: "OK",
    },
    select: { userId: true, problemId: true, submittedAt: true },
  });

  function isSolved(userId: string, problemId: string, assignedAt: Date): boolean {
    const assignedMs = assignedAt.getTime();
    return acSubmissions.some(
      (submission) =>
        submission.userId === userId &&
        submission.problemId === problemId &&
        submission.submittedAt.getTime() >= assignedMs,
    );
  }

  const deadlinePassed = plan.deadline !== null && plan.deadline.getTime() < now.getTime();

  const tasks = plan.tasks.map((task) => {
    const targetIds = task.assignedToId ? [task.assignedToId] : studentIds;

    return {
      taskId: task.id,
      problemId: task.problemId,
      problem: toProblemDto(task.problem),
      assignedToUserId: task.assignedToId,
      students: targetIds.map((userId) => {
        let status: TaskStudentStatus = isSolved(userId, task.problemId, task.createdAt)
          ? "SOLVED"
          : "PENDING";

        if (status === "PENDING" && deadlinePassed) {
          status = "OVERDUE";
        }

        return { userId, status };
      }),
    };
  });

  const allPairs = tasks.flatMap((task) => task.students);
  const groupPairs = tasks
    .filter((task) => task.assignedToUserId === null)
    .flatMap((task) => task.students);
  const groupProgress =
    groupPairs.length === 0
      ? null
      : Math.round(
          (groupPairs.filter((pair) => pair.status === "SOLVED").length / groupPairs.length) *
            10000,
        ) / 10000;

  let planStatus: PlanStatus = "PENDING";

  if (allPairs.some((pair) => pair.status === "OVERDUE")) {
    planStatus = "OVERDUE";
  } else if (allPairs.length > 0 && allPairs.every((pair) => pair.status === "SOLVED")) {
    planStatus = "COMPLETED";
  }

  return { planStatus, groupProgress, tasks };
}

export async function getStudentPlanDetails(
  actorId: string,
  planId: string,
  now = new Date(),
): Promise<StudentPlanDetailsDto> {
  const plan = await prisma.trainingPlan.findUnique({
    where: { id: planId },
    include: {
      tasks: { include: { problem: true }, orderBy: { createdAt: "asc" } },
    },
  });

  if (!plan || !(await findMembership(plan.groupId, actorId))) {
    throw new NotFoundError("Plan not found");
  }

  const assignedTasks = plan.tasks.filter(
    (task) => task.assignedToId === null || task.assignedToId === actorId,
  );
  const acSubmissions = await prisma.submission.findMany({
    where: {
      userId: actorId,
      problemId: { in: assignedTasks.map((task) => task.problemId) },
      verdict: "OK",
    },
    select: { problemId: true, submittedAt: true },
  });
  const deadlinePassed = plan.deadline !== null && plan.deadline.getTime() < now.getTime();

  const tasks = assignedTasks.map((task) => {
    const solved = acSubmissions.some(
      (submission) =>
        submission.problemId === task.problemId &&
        submission.submittedAt.getTime() >= task.createdAt.getTime(),
    );
    const status: TaskStudentStatus = solved
      ? "SOLVED"
      : deadlinePassed
        ? "OVERDUE"
        : "PENDING";

    return { taskId: task.id, problem: toProblemDto(task.problem), status };
  });

  let planStatus: PlanStatus = "PENDING";

  if (tasks.some((task) => task.status === "OVERDUE")) {
    planStatus = "OVERDUE";
  } else if (tasks.length > 0 && tasks.every((task) => task.status === "SOLVED")) {
    planStatus = "COMPLETED";
  }

  return { planStatus, tasks };
}
