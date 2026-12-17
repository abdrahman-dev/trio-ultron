import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { updateLookingForTeam } from "../../features/auth/api";
import { authKeys } from "../../features/auth/authKeys";
import { useAuth } from "../../features/auth/AuthContext";
import { listGroups } from "../../features/coaching/api";
import { coachingKeys } from "../../features/coaching/coachingKeys";
import {
  getTeamCandidates,
  scoreTeam,
  suggestTeam,
  type TeamScore,
} from "../../features/teams/api";
import { teamKeys } from "../../features/teams/teamKeys";
import { ApiError } from "../../services/api";

function teamErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "The team request couldn't be completed. Try again.";
}

function TeamScoreDetails({ title, score }: { title: string; score: TeamScore }) {
  return (
    <div className="rounded-md border border-edge bg-surface p-4">
      <h3 className="font-heading text-lg font-bold">{title}</h3>
      <p className="mt-2 text-2xl font-bold text-ink">{score.score.toFixed(1)} / 100</p>
      <ul className="mt-3 space-y-1 text-sm text-ink">
        {score.members.map((member) => (
          <li key={member.id}>
            {member.displayName} ({member.cfHandle}) · {member.cfRating ?? "Unrated"}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">{score.reason}</p>
    </div>
  );
}

export function TeamBuilderPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);

  const groupsQuery = useQuery({ queryKey: coachingKeys.groups, queryFn: listGroups });
  const coachGroups = groupsQuery.data?.filter((group) => group.role === "COACH") ?? [];
  const activeGroupId = coachGroups.some((group) => group.id === selectedGroupId)
    ? selectedGroupId
    : (coachGroups[0]?.id ?? "");
  const candidatesQuery = useQuery({
    queryKey: teamKeys.candidates(activeGroupId),
    queryFn: () => getTeamCandidates(activeGroupId),
    enabled: Boolean(activeGroupId),
  });

  const optInMutation = useMutation({
    mutationFn: updateLookingForTeam,
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(authKeys.me, updatedUser);
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
  const suggestionMutation = useMutation({
    mutationFn: () => suggestTeam(activeGroupId),
  });
  const scoreMutation = useMutation({
    mutationFn: (memberIds: [string, string, string]) => scoreTeam(activeGroupId, memberIds),
  });

  function changeGroup(groupId: string): void {
    setSelectedGroupId(groupId);
    setSelectedMemberIds([]);
    suggestionMutation.reset();
    scoreMutation.reset();
  }

  function toggleMember(memberId: string): void {
    setSelectedMemberIds((current) => {
      if (current.includes(memberId)) {
        return current.filter((id) => id !== memberId);
      }

      return current.length < 3 ? [...current, memberId] : current;
    });
    scoreMutation.reset();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-3xl font-bold">Team Builder</h1>
        <p className="mt-2 text-muted">Build a balanced three-person team from your group.</p>
      </div>

      <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
        <label className="flex min-h-[44px] items-start gap-3 text-sm font-semibold text-ink">
          <input
            type="checkbox"
            checked={user?.lookingForTeam ?? false}
            disabled={optInMutation.isPending}
            onChange={(event) => optInMutation.mutate(event.target.checked)}
            className="mt-1 h-4 w-4 accent-brand"
          />
          <span>
            Looking for a team
            <span className="mt-1 block font-normal text-muted">
              Opt in as a student. You also need a verified handle and a completed sync to be eligible.
            </span>
          </span>
        </label>
        {optInMutation.isError ? (
          <div className="mt-3">
            <FormAlert tone="error">{teamErrorMessage(optInMutation.error)}</FormAlert>
          </div>
        ) : null}
      </section>

      <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
        <h2 className="font-heading text-lg font-bold">Choose a group</h2>
        {groupsQuery.isPending ? (
          <p className="mt-3 text-sm text-muted">Loading groups...</p>
        ) : groupsQuery.isError ? (
          <div className="mt-3">
            <FormAlert tone="error">Groups couldn't be loaded.</FormAlert>
            <Button variant="secondary" className="mt-3" onClick={() => void groupsQuery.refetch()}>
              Try again
            </Button>
          </div>
        ) : coachGroups.length === 0 ? (
          <p className="mt-3 text-sm text-muted">
            Team suggestions are available to group owners.{" "}
            <Link to="/groups" className="font-semibold text-brand hover:underline">
              Open my groups
            </Link>
          </p>
        ) : (
          <div className="mt-4 max-w-xl">
            <label htmlFor="team-group" className="block text-sm font-semibold text-ink">
              Group
            </label>
            <select
              id="team-group"
              value={activeGroupId}
              onChange={(event) => changeGroup(event.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-md border border-control-edge bg-surface px-2.5 py-1.5 text-base text-ink hover:border-brand"
            >
              {coachGroups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>

      {activeGroupId ? (
        <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-heading text-lg font-bold">Eligible candidates</h2>
              <p className="mt-1 text-sm text-muted">Select three members to score a team.</p>
            </div>
            <Button
              variant="secondary"
              onClick={() => suggestionMutation.mutate()}
              disabled={suggestionMutation.isPending}
              aria-busy={suggestionMutation.isPending}
            >
              {suggestionMutation.isPending ? "Finding team..." : "Suggest a team"}
            </Button>
          </div>

          <div className="mt-4">
            {candidatesQuery.isPending ? (
              <p className="text-sm text-muted">Loading candidates...</p>
            ) : candidatesQuery.isError ? (
              <FormAlert tone="error">{teamErrorMessage(candidatesQuery.error)}</FormAlert>
            ) : candidatesQuery.data.candidates.length === 0 ? (
              <div className="rounded-md border border-edge bg-surface p-4 text-center">
                <Users aria-hidden="true" size={24} strokeWidth={1.65} className="mx-auto text-muted" />
                <p className="mt-2 text-sm text-muted">
                  No eligible students yet. Members must opt in, verify their handle, and complete a sync.
                </p>
              </div>
            ) : (
              <ul className="space-y-2">
                {candidatesQuery.data.candidates.map((candidate) => {
                  const selected = selectedMemberIds.includes(candidate.id);
                  return (
                    <li key={candidate.id} className="rounded-md border border-edge bg-surface p-3">
                      <label className="flex min-h-[44px] items-center gap-3 text-sm text-ink">
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={!selected && selectedMemberIds.length === 3}
                          onChange={() => toggleMember(candidate.id)}
                          className="h-4 w-4 shrink-0 accent-brand"
                        />
                        <span className="min-w-0 flex-1 font-semibold">
                          {candidate.displayName}
                          <span className="font-normal text-muted"> ({candidate.cfHandle})</span>
                        </span>
                        <span className="text-muted">
                          {candidate.cfRating === null ? "Unrated" : `Rating ${candidate.cfRating}`}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {candidatesQuery.data?.truncated ? (
            <p className="mt-3 text-sm text-muted">Showing the top 60 candidates by rating.</p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button
              onClick={() => {
                if (selectedMemberIds.length === 3) {
                  scoreMutation.mutate(selectedMemberIds as [string, string, string]);
                }
              }}
              disabled={selectedMemberIds.length !== 3 || scoreMutation.isPending}
              aria-busy={scoreMutation.isPending}
            >
              {scoreMutation.isPending ? "Scoring..." : "Score selected team"}
            </Button>
            <span className="text-sm text-muted">{selectedMemberIds.length} of 3 selected</span>
          </div>

          {suggestionMutation.isError || scoreMutation.isError ? (
            <div className="mt-4">
              <FormAlert tone="error">
                {teamErrorMessage(suggestionMutation.error ?? scoreMutation.error)}
              </FormAlert>
            </div>
          ) : null}

          {suggestionMutation.data || scoreMutation.data ? (
            <div className="mt-5 space-y-3">
              {suggestionMutation.data ? (
                suggestionMutation.data.sufficient ? (
                  <TeamScoreDetails title="Suggested team" score={suggestionMutation.data.team} />
                ) : (
                  <p className="rounded-md border border-edge bg-surface p-4 text-sm text-muted">
                    At least three eligible candidates are needed. This group has {suggestionMutation.data.candidateCount}.
                  </p>
                )
              ) : null}
              {scoreMutation.data ? (
                <TeamScoreDetails title="Selected team score" score={scoreMutation.data} />
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
