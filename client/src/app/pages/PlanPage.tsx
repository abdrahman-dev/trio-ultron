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
  listPlans,
  type PlanStatus,
  type TaskStudentStatus,
} from "../../features/coaching/api";
import { coachingKeys } from "../../features/coaching/coachingKeys";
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
  const progressQuery = useQuery({
    queryKey: coachingKeys.progress(planId),
    queryFn: () => getPlanProgress(planId),
    enabled: Boolean(planId),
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

  if (progressQuery.isError) {
    const isForbidden = progressQuery.error instanceof ApiError && progressQuery.error.status === 403;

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
            onClick={() => void progressQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (progressQuery.isPending || plansQuery.isPending || groupQuery.isPending) {
    return (
      <div className="space-y-3" aria-hidden="true">
        <div className="h-10 w-64 rounded-md border border-edge bg-raised" />
        <div className="h-32 rounded-md border border-edge bg-raised" />
      </div>
    );
  }

  const progress = progressQuery.data;
  const plan = plansQuery.data?.find((item) => item.id === planId);
  const group = groupQuery.data;
  const memberNames = new Map((group?.members ?? []).map((member) => [member.id, member.displayName]));
  const canManage = group?.role === "COACH";

  return (
    <div className="space-y-6">
      <div>
        {backLink}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-3xl font-bold">{plan?.title ?? "Plan"}</h1>
          <PlanStatusBadge status={progress.planStatus} />
        </div>
        {plan ? (
          <p className="mt-2 text-muted">
            {plan.description ?? "No description"} · Deadline: {formatDate(plan.deadline)}
          </p>
        ) : null}
      </div>

      <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
        {progress.groupProgress === null ? (
          <p className="text-sm text-muted">No tasks yet.</p>
        ) : (
          <ProgressBar label="Group progress" value={progress.groupProgress} max={1} />
        )}

        {progress.tasks.length === 0 ? null : (
          <ul className="mt-4 space-y-2">
            {progress.tasks.map((task) => (
              <li key={task.taskId} className="rounded-md border border-edge bg-surface p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm text-ink" title={task.problemId}>
                    {task.problemId.slice(0, 8)}
                  </span>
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
