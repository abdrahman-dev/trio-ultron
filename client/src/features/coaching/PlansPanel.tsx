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
        <section className="panel-compact border border-[var(--edge-soft)] bg-raised">
          <h2 className="panel-title">New plan</h2>
          <div className="mt-4">
            <CreatePlanForm groupId={groupId} />
          </div>
        </section>
      ) : null}

      {plansQuery.isPending ? (
        <div className="space-y-2" aria-hidden="true">
          <div className="skeleton h-16" />
          <div className="skeleton h-16" />
        </div>
      ) : plansQuery.isError ? (
        <div className="inset">
          <p className="text-sm text-muted">We couldn't load the plans.</p>
          <Button variant="secondary" className="mt-3" onClick={() => void plansQuery.refetch()}>
            Try again
          </Button>
        </div>
      ) : plansQuery.data.length === 0 ? (
        <div className="empty-state">
          <span className="empty-state-icon">
            <ClipboardList aria-hidden="true" size={24} strokeWidth={1.65} />
          </span>
          <p className="empty-state-title">No plans yet</p>
          <p className="empty-state-text">
            {role === "COACH"
              ? "Create a plan above, then assign problems to it."
              : "Your coach has not created a plan for this group yet."}
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {plansQuery.data.map((plan) => (
            <li key={plan.id} className="card flex flex-wrap items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-heading text-[16px] font-extrabold tracking-[-0.02em] text-ink">
                  {plan.title}
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {formatDate(plan.deadline)} · {plan.taskCount} task
                  {plan.taskCount === 1 ? "" : "s"}
                </p>
              </div>
              {role === "COACH" ? (
                <Link to={`/groups/${groupId}/plans/${plan.id}`} className="link-button">
                  Open progress
                </Link>
              ) : (
                <Link to={`/groups/${groupId}/plans/${plan.id}`} className="link-button">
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
