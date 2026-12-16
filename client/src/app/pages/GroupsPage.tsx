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
    <div className="space-y-8">
      <div>
        <h1 className="font-heading text-3xl font-bold">My groups</h1>
        <p className="mt-2 text-muted">
          Training groups you own or joined. Group owners get the coach workspace.
        </p>
      </div>

      <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
        <h2 className="font-heading text-lg font-bold">Create a group</h2>
        <p className="mt-1 text-sm text-muted">
          You become the coach (owner) of the groups you create.
        </p>
        <div className="mt-4 max-w-xl">
          <CreateGroupForm />
        </div>
      </section>

      <section>
        <h2 className="font-heading text-lg font-bold">Your groups</h2>
        {groupsQuery.isPending ? (
          <div className="mt-3 space-y-2" aria-hidden="true">
            <div className="h-16 rounded-md border border-edge bg-raised" />
            <div className="h-16 rounded-md border border-edge bg-raised" />
          </div>
        ) : groupsQuery.isError ? (
          <div className="mt-3 rounded-md border border-edge bg-raised p-4">
            <p className="text-sm text-muted">We couldn't load your groups.</p>
            <Button variant="secondary" className="mt-3" onClick={() => void groupsQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : groupsQuery.data.length === 0 ? (
          <div className="mt-3 rounded-md border border-edge bg-raised p-6 text-center">
            <Users aria-hidden="true" size={24} strokeWidth={1.65} className="mx-auto text-muted" />
            <p className="mt-2 font-semibold text-ink">No groups yet</p>
            <p className="mt-1 text-sm text-muted">
              Create one above, then add students by email.
            </p>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {groupsQuery.data.map((group) => (
              <li
                key={group.id}
                className="flex flex-wrap items-center gap-3 rounded-md border border-edge bg-raised p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-ink">{group.name}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {group.memberCount} member{group.memberCount === 1 ? "" : "s"}
                    {group.description ? ` · ${group.description}` : ""}
                  </p>
                </div>
                <Badge tone={group.role === "COACH" ? "brand" : "neutral"}>{group.role}</Badge>
                <Link
                  to={`/groups/${group.id}`}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-control-edge bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-soft"
                >
                  Open group
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
