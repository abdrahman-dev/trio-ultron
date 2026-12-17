import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CircleCheck, Clock, TriangleAlert } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { useAuth } from "../../features/auth/AuthContext";
import { AssignTasksForm } from "../../features/coaching/AssignTasksForm";
import {
  getGroup,
  getPlanProgress,
  getStudentPlanDetails,
  listPlans,
  type PlanStatus,
  type TaskStudentStatus,
} from "../../features/coaching/api";
import { coachingKeys } from "../../features/coaching/coachingKeys";
import { ProblemLink } from "../../features/problems/ProblemLink";
import { ApiError } from "../../services/api";
import { formatDate } from "../../lib/format";

function TaskStatusBadge({ status }: { status: TaskStudentStatus }) {
  if (status === "SOLVED") {
    return (
      <Badge tone="success" icon={<CircleCheck aria-hidden="true" size={16} strokeWidth={1.65} />}>
        Solved
      </Badge>
    );
  }

  if (status === "OVERDUE") {
    return (
      <Badge tone="danger" icon={<TriangleAlert aria-hidden="true" size={16} strokeWidth={1.65} />}>
        Overdue
      </Badge>
    );
  }

  return (
    <Badge tone="neutral" icon={<Clock aria-hidden="true" size={16} strokeWidth={1.65} />}>
      Pending
    </Badge>
  );
}

function PlanStatusBadge({ status }: { status: PlanStatus }) {
  if (status === "COMPLETED") {
    return <Badge tone="success">Completed</Badge>;
  }

  if (status === "OVERDUE") {
    return <Badge tone="danger">Overdue</Badge>;
  }

  return <Badge tone="neutral">In progress</Badge>;
}

export function PlanPage() {
  const { groupId = "", planId = "" } = useParams<{ groupId: string; planId: string }>();
  const { user } = useAuth();

  const groupQuery = useQuery({
    queryKey: coachingKeys.group(groupId),
    queryFn: () => getGroup(groupId),
    enabled: Boolean(groupId),
  });
  const plansQuery = useQuery({
    queryKey: coachingKeys.plans(groupId),
    queryFn: () => listPlans(groupId),
    enabled: Boolean(groupId),
  });
  const role = groupQuery.data?.role;
  const progressQuery = useQuery({
    queryKey: coachingKeys.progress(planId),
    queryFn: () => getPlanProgress(planId),
    enabled: Boolean(planId) && role === "COACH",
    retry: false,
  });
  const studentPlanQuery = useQuery({
    queryKey: coachingKeys.plan(planId),
    queryFn: () => getStudentPlanDetails(planId),
    enabled: Boolean(planId) && role === "STUDENT",
    retry: false,
  });

  const backLink = (
    <Link
      to={`/groups/${groupId}`}
      className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
    >
      <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.65} />
      Back to group
    </Link>
  );

  const detailsError =
    groupQuery.error ??
    plansQuery.error ??
    (role === "STUDENT" ? studentPlanQuery.error : progressQuery.error);

  if (detailsError) {
    const isForbidden = detailsError instanceof ApiError && detailsError.status === 403;

    return (
      <div className="space-y-4">
        {backLink}
        <div className="rounded-md border border-edge bg-raised p-4">
          <p className="text-sm text-muted">
            {isForbidden
              ? "Only the group owner can view plan progress."
              : "This plan couldn't be loaded. It may not exist, or you may not have access."}
          </p>
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() => {
              void groupQuery.refetch();
              void plansQuery.refetch();
              void progressQuery.refetch();
              void studentPlanQuery.refetch();
            }}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const detailsPending =
    groupQuery.isPending ||
    plansQuery.isPending ||
    (role === "COACH" ? progressQuery.isPending : studentPlanQuery.isPending);

  if (detailsPending) {
    return (
      <div className="space-y-3" aria-hidden="true">
        <div className="h-10 w-64 rounded-md border border-edge bg-raised" />
        <div className="h-32 rounded-md border border-edge bg-raised" />
      </div>
    );
  }

  const plan = plansQuery.data?.find((item) => item.id === planId);
  const group = groupQuery.data;
  const memberNames = new Map((group?.members ?? []).map((member) => [member.id, member.displayName]));
  const canManage = role === "COACH";
  const planStatus =
    role === "STUDENT"
      ? (studentPlanQuery.data?.planStatus ?? "PENDING")
      : (progressQuery.data?.planStatus ?? "PENDING");

  return (
    <div className="space-y-6">
      <div>
        {backLink}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-3xl font-bold">{plan?.title ?? "Plan"}</h1>
          <PlanStatusBadge status={planStatus} />
        </div>
        {plan ? (
          <p className="mt-2 text-muted">
            {plan.description ?? "No description"} · Deadline: {formatDate(plan.deadline)}
          </p>
        ) : null}
      </div>

      {role === "STUDENT" && studentPlanQuery.data ? (
        <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
          <h2 className="font-heading text-lg font-bold">Your tasks</h2>
          {studentPlanQuery.data.tasks.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No tasks are assigned to you yet.</p>
          ) : (
            <ul className="mt-3 space-y-2">
              {studentPlanQuery.data.tasks.map((task) => (
                <li
                  key={task.taskId}
                  className="flex flex-wrap items-center gap-2 rounded-md border border-edge bg-surface p-3"
                >
                  <span className="min-w-0 flex-1">
                    <ProblemLink problem={task.problem} />
                  </span>
                  <TaskStatusBadge status={task.status} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {role === "COACH" && progressQuery.data ? (
        <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
          {progressQuery.data.groupProgress === null ? (
            <p className="text-sm text-muted">No group tasks yet.</p>
          ) : (
            <ProgressBar label="Group progress" value={progressQuery.data.groupProgress} max={1} />
          )}

          {progressQuery.data.tasks.length === 0 ? null : (
            <ul className="mt-4 space-y-2">
              {progressQuery.data.tasks.map((task) => (
                <li key={task.taskId} className="rounded-md border border-edge bg-surface p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <ProblemLink problem={task.problem} />
                    <span className="text-sm text-muted">
                      {task.assignedToUserId
                        ? `Assigned to ${memberNames.get(task.assignedToUserId) ?? "a student"}`
                        : "Group task"}
                    </span>
                  </div>
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {task.students.map((student) => (
                      <li key={student.userId} className="flex items-center gap-1.5">
                        <span className="text-sm text-ink">
                          {memberNames.get(student.userId) ?? "Student"}
                        </span>
                        <TaskStatusBadge status={student.status} />
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {canManage && group ? (
        <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
          <h2 className="font-heading text-lg font-bold">Assign problems</h2>
          <div className="mt-4 max-w-xl">
            <AssignTasksForm
              planId={planId}
              ownerId={user?.id ?? ""}
              members={group.members ?? []}
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}
