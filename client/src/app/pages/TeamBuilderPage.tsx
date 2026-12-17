import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { updateLookingForTeam } from "../../features/auth/api";
import { authKeys } from "../../features/auth/authKeys";
import { useAuth } from "../../features/auth/AuthContext";
import {
  getGroup,
  listGroups,
  type GroupMember,
} from "../../features/coaching/api";
import { coachingKeys } from "../../features/coaching/coachingKeys";
import {
  getTeamCandidates,
  scoreTeam,
  suggestTeam,
  type TeamCandidate,
  type TeamScore,
} from "../../features/teams/api";
import { teamKeys } from "../../features/teams/teamKeys";
import { ApiError } from "../../services/api";

const SECONDARY_LINK_CLASS =
  "inline-flex min-h-[44px] items-center justify-center rounded-md border border-control-edge bg-surface px-3 py-1.5 text-sm font-semibold text-ink transition-colors duration-150 ease-out hover:bg-soft";

type ReadinessStatus = "eligible" | "ineligible" | "not-shown";

interface StudentReadiness {
  member: GroupMember;
  status: ReadinessStatus;
  verified: boolean;
  synced: boolean | null;
  optedIn: boolean | null;
  nextStep: string;
}

function teamErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "The team request couldn't be completed. Try again.";
}

function deriveStudentReadiness(
  members: readonly GroupMember[],
  candidateIds: ReadonlySet<string>,
  truncated: boolean,
  ownerId: string,
): StudentReadiness[] {
  return members
    .filter((member) => {
      if (member.id === ownerId) {
        return false;
      }

      // SEC-3.7 omits role on unverified member DTOs; in the MVP the owner is the only COACH.
      return member.verified ? member.role === "STUDENT" : true;
    })
    .map((member): StudentReadiness => {
      if (!member.verified) {
        return {
          member,
          status: "ineligible",
          verified: false,
          synced: null,
          optedIn: null,
          nextStep: "Ask them to verify their Codeforces handle.",
        };
      }

      const synced = member.lastSyncedAt !== null;

      if (!synced) {
        return {
          member,
          status: "ineligible",
          verified: true,
          synced: false,
          optedIn: null,
          nextStep: "Ask them to sync their Codeforces submissions.",
        };
      }

      if (candidateIds.has(member.id)) {
        return {
          member,
          status: "eligible",
          verified: true,
          synced: true,
          optedIn: true,
          nextStep: "",
        };
      }

      if (truncated) {
        return {
          member,
          status: "not-shown",
          verified: true,
          synced: true,
          optedIn: null,
          nextStep: "Candidate list is capped at 60; confirm they opted in as Looking for a team.",
        };
      }

      return {
        member,
        status: "ineligible",
        verified: true,
        synced: true,
        optedIn: false,
        nextStep: "Ask them to opt in as Looking for a team.",
      };
    });
}

function StateBadge({ value }: { value: boolean | null }) {
  if (value === null) {
    return <Badge tone="neutral">Unknown</Badge>;
  }

  return <Badge tone={value ? "success" : "warning"}>{value ? "Yes" : "No"}</Badge>;
}

function CandidateTopicSignals({ candidate }: { candidate: TeamCandidate }) {
  const strongTags = candidate.strongTags.slice(0, 3);
  const weakTags = candidate.weakTags.slice(0, 3);

  if (strongTags.length === 0 && weakTags.length === 0) {
    return <p className="mt-2 text-xs text-muted">Not enough synced topic data yet.</p>;
  }

  return (
    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
      {strongTags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-muted">Strong:</span>
          {strongTags.map((topic) => (
            <Badge key={topic.tag} tone="success">
              {topic.tag}
            </Badge>
          ))}
        </div>
      ) : null}
      {weakTags.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-muted">Weak:</span>
          {weakTags.map((topic) => (
            <Badge key={topic.tag} tone="warning">
              {topic.tag}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function TeamScoreDetails({ title, score }: { title: string; score: TeamScore }) {
  const contributionByMember = new Map(
    score.contributions.map((contribution) => [contribution.memberId, contribution]),
  );

  return (
    <div className="rounded-md border border-edge bg-surface p-4">
      <h3 className="font-heading text-lg font-bold">{title}</h3>
      <p className="mt-2 font-heading text-4xl font-extrabold leading-none text-ink">
        {score.score.toFixed(1)}
        <span className="ml-1 text-base font-semibold text-muted">/ 100</span>
      </p>
      <div className="mt-3">
        <ProgressBar label="Team score" value={score.score} max={100} />
      </div>
      <ul className="mt-4 space-y-2">
        {score.members.map((member) => {
          const contribution = contributionByMember.get(member.id);
          return (
            <li key={member.id} className="rounded-md border border-edge bg-raised p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-ink">{member.displayName}</span>
                <span className="text-sm text-muted">
                  {member.cfHandle} · {member.cfRating ?? "Unrated"}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-sm">
                <span className="text-muted">Contributing tag:</span>
                {contribution?.tag ? (
                  <>
                    <Badge tone="brand">{contribution.tag}</Badge>
                    <span className="text-xs text-muted">
                      {contribution.exclusive ? "Unique to this member" : "Shared with teammates"}
                    </span>
                  </>
                ) : (
                  <span className="text-muted">None yet</span>
                )}
              </div>
            </li>
          );
        })}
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
  const [cooldownStartSeconds, setCooldownStartSeconds] = useState<number | null>(null);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);

  const groupsQuery = useQuery({ queryKey: coachingKeys.groups, queryFn: listGroups });
  const coachGroups = groupsQuery.data?.filter((group) => group.role === "COACH") ?? [];
  const activeGroupId = coachGroups.some((group) => group.id === selectedGroupId)
    ? selectedGroupId
    : (coachGroups[0]?.id ?? "");
  const groupQuery = useQuery({
    queryKey: coachingKeys.group(activeGroupId),
    queryFn: () => getGroup(activeGroupId),
    enabled: Boolean(activeGroupId),
  });
  const candidatesQuery = useQuery({
    queryKey: teamKeys.candidates(activeGroupId),
    queryFn: () => getTeamCandidates(activeGroupId),
    enabled: Boolean(activeGroupId),
  });

  useEffect(() => {
    if (cooldownStartSeconds === null) {
      setCooldownRemaining(0);
      return;
    }

    const deadline = Date.now() + cooldownStartSeconds * 1000;
    const update = () => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setCooldownRemaining(remaining);

      if (remaining === 0) {
        setCooldownStartSeconds(null);
      }
    };

    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [cooldownStartSeconds]);

  function startCooldown(error: unknown): void {
    if (error instanceof ApiError && error.status === 429 && error.retryAfterSeconds !== null) {
      setCooldownRemaining(error.retryAfterSeconds);
      setCooldownStartSeconds(error.retryAfterSeconds);
    }
  }

  const optInMutation = useMutation({
    mutationFn: updateLookingForTeam,
    onSuccess: (updatedUser) => {
      queryClient.setQueryData(authKeys.me, updatedUser);
      void queryClient.invalidateQueries({ queryKey: teamKeys.all });
    },
  });
  const suggestionMutation = useMutation({
    mutationFn: () => suggestTeam(activeGroupId),
    onError: startCooldown,
  });
  const scoreMutation = useMutation({
    mutationFn: (memberIds: [string, string, string]) => scoreTeam(activeGroupId, memberIds),
    onError: startCooldown,
  });

  const candidates = candidatesQuery.data?.candidates ?? [];
  const truncated = candidatesQuery.data?.truncated ?? false;
  const studentReadiness =
    groupQuery.data && candidatesQuery.data
      ? deriveStudentReadiness(
          groupQuery.data.members ?? [],
          new Set(candidates.map((candidate) => candidate.id)),
          truncated,
          user?.id ?? "",
        )
      : [];
  const readinessUnavailable = groupQuery.isError || candidatesQuery.isError;
  const mutationError = suggestionMutation.error ?? scoreMutation.error;
  let mutationErrorMessage: string | null = null;

  if (cooldownRemaining > 0) {
    mutationErrorMessage = `Try again in ${cooldownRemaining} seconds`;
  } else if (mutationError) {
    mutationErrorMessage =
      mutationError instanceof ApiError && mutationError.status === 429
        ? "You can try again now."
        : teamErrorMessage(mutationError);
  }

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

  const insufficientCandidates =
    !candidatesQuery.isPending &&
    !candidatesQuery.isError &&
    candidates.length > 0 &&
    candidates.length < 3;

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
        <>
          <section
            aria-labelledby="readiness-heading"
            className="rounded-md border border-edge bg-raised p-4 sm:p-6"
          >
            <h2 id="readiness-heading" className="font-heading text-lg font-bold">
              Member readiness
            </h2>
            <p className="mt-1 text-sm text-muted">
              Only STUDENT members who verify a Codeforces handle, complete a sync, and opt in can be
              selected. This readiness list is visible only to the group owner.
            </p>

            {groupQuery.isPending || candidatesQuery.isPending ? (
              <p className="mt-4 text-sm text-muted">Loading member readiness...</p>
            ) : readinessUnavailable ? (
              <div className="mt-4">
                <FormAlert tone="error">Member readiness couldn't be loaded.</FormAlert>
                <Button
                  variant="secondary"
                  className="mt-3"
                  onClick={() => {
                    if (groupQuery.isError) {
                      void groupQuery.refetch();
                    }
                    if (candidatesQuery.isError) {
                      void candidatesQuery.refetch();
                    }
                  }}
                >
                  Try again
                </Button>
              </div>
            ) : (
              <>
                <p className="mt-4 text-sm font-semibold text-ink">
                  {studentReadiness.length === 0
                    ? "No student members are in this group yet."
                    : truncated
                      ? `${candidates.length}+ of ${studentReadiness.length} students are eligible (candidate list capped at 60).`
                      : `${candidates.length} of ${studentReadiness.length} student${
                          studentReadiness.length === 1 ? "" : "s"
                        } eligible.`}
                </p>
                {studentReadiness.length > 0 ? (
                  <ul className="mt-3 space-y-2">
                    {studentReadiness.map((readiness) => {
                      const statusTone =
                        readiness.status === "eligible"
                          ? "success"
                          : readiness.status === "ineligible"
                            ? "warning"
                            : "neutral";
                      const statusLabel =
                        readiness.status === "eligible"
                          ? "Eligible"
                          : readiness.status === "ineligible"
                            ? "Not eligible yet"
                            : "Not shown";

                      return (
                        <li
                          key={readiness.member.id}
                          className="rounded-md border border-edge bg-surface p-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-ink">
                              {readiness.member.displayName}
                            </span>
                            <Badge tone={statusTone}>{statusLabel}</Badge>
                          </div>
                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                            <span className="inline-flex items-center gap-1.5">
                              <span className="text-muted">Verified:</span>
                              <StateBadge value={readiness.verified} />
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <span className="text-muted">Synced:</span>
                              <StateBadge value={readiness.synced} />
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <span className="text-muted">Opted in:</span>
                              <StateBadge value={readiness.optedIn} />
                            </span>
                          </div>
                          {readiness.status === "eligible" ? (
                            <p className="mt-2 text-sm text-muted">Ready to select below.</p>
                          ) : (
                            <p className="mt-2 text-sm text-muted">
                              <span className="font-semibold text-ink">Next step:</span>{" "}
                              {readiness.nextStep}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </>
            )}
          </section>

          <section className="rounded-md border border-edge bg-raised p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-lg font-bold">Eligible candidates</h2>
                <p className="mt-1 text-sm text-muted">Select three members to score a team.</p>
              </div>
              <Button
                onClick={() => suggestionMutation.mutate()}
                disabled={
                  suggestionMutation.isPending ||
                  candidatesQuery.isPending ||
                  candidatesQuery.isError ||
                  candidates.length < 3 ||
                  cooldownRemaining > 0
                }
                aria-busy={suggestionMutation.isPending}
              >
                {suggestionMutation.isPending ? "Finding team..." : "Suggest a team"}
              </Button>
            </div>

            <div className="mt-4">
              {candidatesQuery.isPending ? (
                <p className="text-sm text-muted">Loading candidates...</p>
              ) : candidatesQuery.isError ? (
                <div>
                  <FormAlert tone="error">{teamErrorMessage(candidatesQuery.error)}</FormAlert>
                  <Button
                    variant="secondary"
                    className="mt-3"
                    onClick={() => void candidatesQuery.refetch()}
                  >
                    Try again
                  </Button>
                </div>
              ) : candidates.length === 0 ? (
                <div className="rounded-md border border-edge bg-surface p-6 text-center">
                  <Users
                    aria-hidden="true"
                    size={24}
                    strokeWidth={1.65}
                    className="mx-auto text-muted"
                  />
                  <h3 className="mt-2 font-heading text-lg font-bold">No eligible candidates yet</h3>
                  <p className="mt-1 text-sm text-muted">
                    Members need to opt in, verify their handle, and complete a sync.
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {studentReadiness.length > 0
                      ? "Use the member readiness list above to see what each student still needs."
                      : "Add student members to this group, then have them opt in, verify, and sync."}
                  </p>
                  <Link
                    to={`/groups/${activeGroupId}`}
                    className={`${SECONDARY_LINK_CLASS} mt-4`}
                  >
                    Open group members
                  </Link>
                </div>
              ) : (
                <>
                  <ul className="space-y-2">
                    {candidates.map((candidate) => {
                      const selected = selectedMemberIds.includes(candidate.id);
                      const selectionDisabled = !selected && selectedMemberIds.length === 3;

                      return (
                        <li
                          key={candidate.id}
                          className="rounded-md border border-edge bg-surface p-3"
                        >
                          <label className="flex min-h-[44px] items-center gap-3 text-sm text-ink">
                            <input
                              type="checkbox"
                              checked={selected}
                              disabled={selectionDisabled}
                              onChange={() => toggleMember(candidate.id)}
                              className="h-4 w-4 shrink-0 accent-brand"
                            />
                            <span className="min-w-0 flex-1 font-semibold">
                              {candidate.displayName}
                              <span className="font-normal text-muted">
                                {" "}
                                ({candidate.cfHandle})
                              </span>
                            </span>
                            <span className="text-muted">
                              {candidate.cfRating === null
                                ? "Unrated"
                                : `Rating ${candidate.cfRating}`}
                            </span>
                          </label>
                          <CandidateTopicSignals candidate={candidate} />
                        </li>
                      );
                    })}
                  </ul>
                  {truncated ? (
                    <p className="mt-3 text-sm text-muted">Showing top 60 by rating.</p>
                  ) : null}
                </>
              )}
            </div>

            {insufficientCandidates ? (
              <div className="mt-4 rounded-md border border-edge bg-surface p-4">
                <p className="text-sm font-semibold text-ink">
                  At least three eligible candidates are needed to suggest a team.
                </p>
                <p className="mt-1 text-sm text-muted">
                  {candidates.length} of 3 candidates ready — {3 - candidates.length} more needed.
                  Members need to opt in, verify their handle, and complete a sync.
                </p>
              </div>
            ) : null}

            {selectedMemberIds.length === 3 ? (
              <p className="mt-3 text-sm text-muted" role="status">
                Three members selected. Uncheck one to choose a different student.
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                onClick={() => {
                  if (selectedMemberIds.length === 3) {
                    scoreMutation.mutate(selectedMemberIds as [string, string, string]);
                  }
                }}
                disabled={
                  selectedMemberIds.length !== 3 ||
                  scoreMutation.isPending ||
                  cooldownRemaining > 0
                }
                aria-busy={scoreMutation.isPending}
              >
                {scoreMutation.isPending ? "Scoring..." : "Score selected team"}
              </Button>
              <span className="text-sm text-muted">{selectedMemberIds.length} of 3 selected</span>
            </div>

            {mutationErrorMessage ? (
              <div className="mt-4">
                <FormAlert tone="error">{mutationErrorMessage}</FormAlert>
              </div>
            ) : null}

            {suggestionMutation.data || scoreMutation.data ? (
              <div className="mt-5 space-y-3">
                {suggestionMutation.data ? (
                  suggestionMutation.data.sufficient ? (
                    <TeamScoreDetails title="Suggested team" score={suggestionMutation.data.team} />
                  ) : (
                    <div className="rounded-md border border-edge bg-surface p-4">
                      <h3 className="font-heading text-lg font-bold">
                        Not enough eligible candidates yet
                      </h3>
                      <p className="mt-1 text-sm text-muted">
                        At least three eligible candidates are needed to suggest a team. This group
                        has {suggestionMutation.data.candidateCount} eligible candidate
                        {suggestionMutation.data.candidateCount === 1 ? "" : "s"}.
                      </p>
                      <p className="mt-1 text-sm text-muted">
                        Members need to opt in, verify their handle, and complete a sync.
                      </p>
                    </div>
                  )
                ) : null}
                {scoreMutation.data ? (
                  <TeamScoreDetails title="Selected team score" score={scoreMutation.data} />
                ) : null}
              </div>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}
