import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ClipboardList } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { formatDate } from "../../lib/format";
import { listPlans, type GroupRole } from "./api";
import { coachingKeys } from "./coachingKeys";
import { CreatePlanForm } from "./CreatePlanForm";

interface PlansPanelProps {
  groupId: string;
  role: GroupRole;
}

export function PlansPanel({ groupId, role }: PlansPanelProps) {
  const plansQuery = useQuery({
    queryKey: coachingKeys.plans(groupId),
    queryFn: () => listPlans(groupId),
  });

  return (
    <div className="space-y-6">
      {role === "COACH" ? (
        <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
          <h2 className="font-heading text-lg font-bold">New plan</h2>
          <div className="mt-4">
            <CreatePlanForm groupId={groupId} />
          </div>
        </section>
      ) : null}

      {plansQuery.isPending ? (
        <div className="space-y-2" aria-hidden="true">
          <div className="h-16 rounded-md border border-edge bg-raised" />
          <div className="h-16 rounded-md border border-edge bg-raised" />
        </div>
      ) : plansQuery.isError ? (
        <div className="rounded-md border border-edge bg-raised p-4">
          <p className="text-sm text-muted">We couldn't load the plans.</p>
          <Button variant="secondary" className="mt-3" onClick={() => void plansQuery.refetch()}>
            Try again
          </Button>
        </div>
      ) : plansQuery.data.length === 0 ? (
        <div className="rounded-md border border-edge bg-raised p-6 text-center">
          <ClipboardList aria-hidden="true" size={24} strokeWidth={1.65} className="mx-auto text-muted" />
          <p className="mt-2 font-semibold text-ink">No plans yet</p>
          <p className="mt-1 text-sm text-muted">
            {role === "COACH"
              ? "Create a plan above, then assign problems to it."
              : "Your coach has not created a plan for this group yet."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {plansQuery.data.map((plan) => (
            <li
              key={plan.id}
              className="flex flex-wrap items-center gap-3 rounded-md border border-edge bg-raised p-4"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{plan.title}</p>
                <p className="mt-0.5 text-sm text-muted">
                  {formatDate(plan.deadline)} · {plan.taskCount} task
                  {plan.taskCount === 1 ? "" : "s"}
                </p>
              </div>
              {role === "COACH" ? (
                <Link
                  to={`/groups/${groupId}/plans/${plan.id}`}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-control-edge bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-soft"
                >
                  Open progress
                </Link>
              ) : (
                <Link
                  to={`/groups/${groupId}/plans/${plan.id}`}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-control-edge bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-soft"
                >
                  View tasks
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
