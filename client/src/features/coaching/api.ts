import { apiFetch } from "../../services/api";
import type { Problem } from "../problems/api";

export type GroupRole = "COACH" | "STUDENT";

export interface GroupSummary {
  id: string;
  name: string;
  description: string | null;
  role: GroupRole;
  memberCount: number;
  createdAt: string;
}

export type GroupMember =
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

export interface GroupDetails extends GroupSummary {
  members?: GroupMember[];
}

export interface PlanSummary {
  id: string;
  groupId: string;
  title: string;
  description: string | null;
  deadline: string | null;
  createdAt: string;
  taskCount: number;
}

export type TaskStudentStatus = "SOLVED" | "PENDING" | "OVERDUE";
export type PlanStatus = "PENDING" | "OVERDUE" | "COMPLETED";

export interface PlanProgress {
  planStatus: PlanStatus;
  groupProgress: number | null;
  tasks: {
    taskId: string;
    problemId: string;
    problem: Problem;
    assignedToUserId: string | null;
    students: { userId: string; status: TaskStudentStatus }[];
  }[];
}

export interface StudentPlanDetails {
  planStatus: PlanStatus;
  tasks: {
    taskId: string;
    problem: Problem;
    status: TaskStudentStatus;
  }[];
}

export interface CreateGroupInput {
  name: string;
  description?: string;
}

export interface CreatePlanInput {
  title: string;
  description?: string;
  deadline?: string;
}

export interface TaskSummary {
  id: string;
  planId: string;
  problemId: string;
  assignedToUserId: string | null;
  createdAt: string;
}

export interface AssignTasksInput {
  problemIds: string[];
  assignedToUserId: string | null;
}

export interface OpenAssignedTask {
  taskId: string;
  groupId: string;
  groupName: string;
  planId: string;
  planTitle: string;
  deadline: string | null;
  problem: Problem;
  status: TaskStudentStatus;
}

export function listGroups(): Promise<GroupSummary[]> {
  return apiFetch<GroupSummary[]>("/groups");
}

export function createGroup(input: CreateGroupInput): Promise<GroupSummary> {
  return apiFetch<GroupSummary>("/groups", { method: "POST", body: input });
}

export function getGroup(groupId: string): Promise<GroupDetails> {
  return apiFetch<GroupDetails>(`/groups/${groupId}`);
}

export function addGroupMember(groupId: string, email: string): Promise<GroupMember> {
  return apiFetch<GroupMember>(`/groups/${groupId}/members`, {
    method: "POST",
    body: { email },
  });
}

export function removeGroupMember(
  groupId: string,
  userId: string,
): Promise<{ removed: true }> {
  return apiFetch<{ removed: true }>(`/groups/${groupId}/members/${userId}`, {
    method: "DELETE",
  });
}

export function listPlans(groupId: string): Promise<PlanSummary[]> {
  return apiFetch<PlanSummary[]>(`/groups/${groupId}/plans`);
}

export function createPlan(groupId: string, input: CreatePlanInput): Promise<PlanSummary> {
  return apiFetch<PlanSummary>(`/groups/${groupId}/plans`, { method: "POST", body: input });
}

export function getPlanProgress(planId: string): Promise<PlanProgress> {
  return apiFetch<PlanProgress>(`/plans/${planId}/progress`);
}

export function getStudentPlanDetails(planId: string): Promise<StudentPlanDetails> {
  return apiFetch<StudentPlanDetails>(`/plans/${planId}`);
}

export function assignTasks(planId: string, input: AssignTasksInput): Promise<TaskSummary[]> {
  return apiFetch<TaskSummary[]>(`/plans/${planId}/tasks`, { method: "POST", body: input });
}

export async function getOpenAssignedTasks(): Promise<OpenAssignedTask[]> {
  const groups = await listGroups();
  const studentGroups = groups.filter((group) => group.role === "STUDENT");
  const groupsWithPlans = await Promise.all(
    studentGroups.map(async (group) => ({ group, plans: await listPlans(group.id) })),
  );
  const planEntries = groupsWithPlans.flatMap(({ group, plans }) =>
    plans.map((plan) => ({ group, plan })),
  );
  const plansWithTasks = await Promise.all(
    planEntries.map(async ({ group, plan }) => ({
      group,
      plan,
      details: await getStudentPlanDetails(plan.id),
    })),
  );

  return plansWithTasks.flatMap(({ group, plan, details }) =>
    details.tasks
      .filter((task) => task.status !== "SOLVED")
      .map((task) => ({
        taskId: task.taskId,
        groupId: group.id,
        groupName: group.name,
        planId: plan.id,
        planTitle: plan.title,
        deadline: plan.deadline,
        problem: task.problem,
        status: task.status,
      })),
  );
}
