import { apiFetch } from "../../services/api";

export interface TeamStrength {
  tag: string;
  strength: number;
}

export interface TeamCandidate {
  id: string;
  displayName: string;
  verified: true;
  cfHandle: string;
  cfRating: number | null;
  strongTags: { tag: string }[];
  weakTags: { tag: string }[];
  strengths: TeamStrength[];
}

export interface TeamContribution {
  memberId: string;
  tag: string | null;
  exclusive: boolean;
}

export interface TeamScore {
  members: [TeamCandidate, TeamCandidate, TeamCandidate];
  coverage: number;
  overlap: number;
  spread: number;
  score: number;
  contributions: TeamContribution[];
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
