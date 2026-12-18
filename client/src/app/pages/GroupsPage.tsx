import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { CreateGroupForm } from "../../features/coaching/CreateGroupForm";
import { listGroups } from "../../features/coaching/api";
import { coachingKeys } from "../../features/coaching/coachingKeys";

export function GroupsPage() {
  const groupsQuery = useQuery({ queryKey: coachingKeys.groups, queryFn: listGroups });

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">My groups</h1>
        <p className="page-lede">
          Training groups you own or joined. Group owners get the coach workspace.
        </p>
      </header>

      <div className="groups-layout">
        <section className="section-block" aria-labelledby="your-groups-heading">
          <h2 id="your-groups-heading" className="section-title">
            Your groups
          </h2>
          {groupsQuery.isPending ? (
            <div className="space-y-2" aria-hidden="true">
              <div className="skeleton h-16" />
              <div className="skeleton h-16" />
            </div>
          ) : groupsQuery.isError ? (
            <div className="panel">
              <p className="text-sm text-muted">We couldn't load your groups.</p>
              <Button
                variant="secondary"
                className="mt-3"
                onClick={() => void groupsQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          ) : groupsQuery.data.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state-icon">
                <Users aria-hidden="true" size={24} strokeWidth={1.65} />
              </span>
              <p className="empty-state-title">No groups yet</p>
              <p className="empty-state-text">
                Create a group, then add students by email. Each group holds your training plans,
                the assigned problems, and every member&apos;s progress.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {groupsQuery.data.map((group) => (
                <li key={group.id} className="card flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-heading text-[16px] font-extrabold tracking-[-0.02em] text-ink">
                      {group.name}
                    </p>
                    <p className="mt-0.5 text-sm text-muted">
                      {group.memberCount} member{group.memberCount === 1 ? "" : "s"}
                      {group.description ? ` · ${group.description}` : ""}
                    </p>
                  </div>
                  <Badge tone={group.role === "COACH" ? "brand" : "neutral"}>{group.role}</Badge>
                  <Link to={`/groups/${group.id}`} className="link-button">
                    Open group
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel groups-create" aria-labelledby="create-group-heading">
          <div className="panel-head">
            <div>
              <h2 id="create-group-heading" className="panel-title">
                Create a group
              </h2>
              <p className="panel-note">You become the coach of the groups you create.</p>
            </div>
          </div>
          <div className="mt-4">
            <CreateGroupForm />
          </div>
        </section>
      </div>
    </div>
  );
}
