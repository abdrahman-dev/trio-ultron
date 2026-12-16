import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { useAuth } from "../../features/auth/AuthContext";
import { GroupMembersPanel } from "../../features/coaching/GroupMembersPanel";
import { PlansPanel } from "../../features/coaching/PlansPanel";
import { getGroup } from "../../features/coaching/api";
import { coachingKeys } from "../../features/coaching/coachingKeys";

type Tab = "members" | "plans";

const TAB_CLASS =
  "inline-flex min-h-[44px] items-center border-b-2 px-3 text-sm font-semibold transition-colors duration-150 ease-out";

export function GroupPage() {
  const { groupId = "" } = useParams<{ groupId: string }>();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("members");
  const groupQuery = useQuery({
    queryKey: coachingKeys.group(groupId),
    queryFn: () => getGroup(groupId),
    enabled: Boolean(groupId),
  });

  if (groupQuery.isPending) {
    return (
      <div className="space-y-3" aria-hidden="true">
        <div className="h-10 w-64 rounded-md border border-edge bg-raised" />
        <div className="h-32 rounded-md border border-edge bg-raised" />
      </div>
    );
  }

  if (groupQuery.isError) {
    return (
      <div className="rounded-md border border-edge bg-raised p-4">
        <p className="text-sm text-muted">
          This group couldn't be loaded. It may not exist, or you may not have access.
        </p>
        <Button variant="secondary" className="mt-3" onClick={() => void groupQuery.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const group = groupQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/groups"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
        >
          <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.65} />
          My groups
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-3xl font-bold">{group.name}</h1>
          <Badge tone={group.role === "COACH" ? "brand" : "neutral"}>{group.role}</Badge>
        </div>
        {group.description ? <p className="mt-2 text-muted">{group.description}</p> : null}
        <p className="mt-1 text-sm text-muted">
          {group.memberCount} member{group.memberCount === 1 ? "" : "s"}
        </p>
      </div>

      <div role="tablist" aria-label="Group sections" className="flex gap-1 border-b border-edge">
        {(
          [
            ["members", "Members"],
            ["plans", "Plans"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`group-tab-${value}`}
            aria-selected={tab === value}
            aria-controls={`group-panel-${value}`}
            onClick={() => setTab(value)}
            className={`${TAB_CLASS} ${
              tab === value
                ? "border-brand text-brand"
                : "border-transparent text-muted hover:bg-soft hover:text-ink"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`group-panel-${tab}`}
        aria-labelledby={`group-tab-${tab}`}
        className="rounded-md border border-edge bg-raised p-4 sm:p-6"
      >
        {tab === "members" ? (
          <GroupMembersPanel
            groupId={group.id}
            role={group.role}
            ownerId={user?.id ?? ""}
            members={group.members}
          />
        ) : (
          <PlansPanel groupId={group.id} role={group.role} />
        )}
      </div>
    </div>
  );
}
