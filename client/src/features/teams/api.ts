import { apiFetch } from "../../services/api";

export interface TeamCandidate {
  id: string;
  displayName: string;
  cfHandle: string;
  cfRating: number | null;
}

export interface TeamScore {
  members: [TeamCandidate, TeamCandidate, TeamCandidate];
  coverage: number;
  overlap: number;
  spread: number;
  score: number;
  reason: string;
}

export type TeamSuggestion =
  | { sufficient: false; candidateCount: number; team: null }
  | { sufficient: true; candidateCount: number; team: TeamScore };

export function getTeamCandidates(
  groupId: string,
): Promise<{ candidates: TeamCandidate[]; truncated: boolean }> {
  return apiFetch(`/groups/${groupId}/team-candidates`);
}

export function scoreTeam(groupId: string, memberIds: [string, string, string]): Promise<TeamScore> {
  return apiFetch<TeamScore>(`/groups/${groupId}/team-score`, {
    method: "POST",
    body: { memberIds },
  });
}

export function suggestTeam(groupId: string): Promise<TeamSuggestion> {
  return apiFetch(`/groups/${groupId}/team-suggestion`);
}
