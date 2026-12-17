export interface TeamStrength {
  tag: string;
  strength: number;
}

export interface TeamScoringMember {
  id: string;
  displayName: string;
  cfRating: number | null;
  strengths: readonly TeamStrength[];
}

export interface TeamContribution {
  memberId: string;
  tag: string | null;
  exclusive: boolean;
}

export interface TeamScoreComputation<T extends TeamScoringMember> {
  members: [T, T, T];
  coverage: number;
  overlap: number;
  spread: number;
  score: number;
  contributions: TeamContribution[];
  reason: string;
}

export function calculateTopicStrength(attempted: number, solveRate: number): number {
  return solveRate * Math.min(1, attempted / 10);
}

function average(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function strongestFirst(left: TeamStrength, right: TeamStrength): number {
  return right.strength - left.strength || left.tag.localeCompare(right.tag);
}

export function calculateTeamScore<T extends TeamScoringMember>(
  members: readonly [T, T, T],
): TeamScoreComputation<T> {
  const vectors = members.map((member) => new Map(member.strengths.map((row) => [row.tag, row.strength])));
  const tags = [...new Set(members.flatMap((member) => member.strengths.map((row) => row.tag)))].sort(
    (left, right) => left.localeCompare(right),
  );
  const coverage = average(
    tags.map((tag) => Math.max(...vectors.map((vector) => vector.get(tag) ?? 0))),
  );
  const overlap = average(
    tags.map((tag) => Math.min(...vectors.map((vector) => vector.get(tag) ?? 0))),
  );
  const ratings = members.map((member) => member.cfRating ?? 0);
  const spread = (Math.max(...ratings) - Math.min(...ratings)) / 1000;
  const rawScore = 100 * (0.6 * coverage + 0.2 * (1 - overlap) - 0.2 * Math.min(spread, 1));
  const contributions = members.map((member, memberIndex): TeamContribution => {
    const exclusive = member.strengths
      .filter(
        (row) =>
          row.strength > 0 &&
          vectors.every(
            (vector, vectorIndex) => vectorIndex === memberIndex || (vector.get(row.tag) ?? 0) === 0,
          ),
      )
      .sort(strongestFirst);
    const bestExclusive = exclusive[0];

    if (bestExclusive) {
      return { memberId: member.id, tag: bestExclusive.tag, exclusive: true };
    }

    const bestOverall = [...member.strengths].sort(strongestFirst)[0];
    return { memberId: member.id, tag: bestOverall?.tag ?? null, exclusive: false };
  });
  const reason = members
    .map((member, index) => {
      const contribution = contributions[index];
      if (!contribution?.tag) {
        return `${member.displayName} has no synced topic attempts yet.`;
      }
      if (contribution.exclusive) {
        return `${member.displayName} strengthens ${contribution.tag}, which the other members lack.`;
      }
      return `${member.displayName}'s strongest shared topic is ${contribution.tag}.`;
    })
    .join(" ");

  return {
    members: [members[0], members[1], members[2]],
    coverage,
    overlap,
    spread,
    score: Math.max(0, Math.min(100, rawScore)),
    contributions,
    reason,
  };
}

export function findBestTeam<T extends TeamScoringMember>(
  candidates: readonly T[],
): TeamScoreComputation<T> | null {
  let best: TeamScoreComputation<T> | null = null;

  for (let first = 0; first < candidates.length - 2; first += 1) {
    for (let second = first + 1; second < candidates.length - 1; second += 1) {
      for (let third = second + 1; third < candidates.length; third += 1) {
        const firstMember = candidates[first];
        const secondMember = candidates[second];
        const thirdMember = candidates[third];
        if (!firstMember || !secondMember || !thirdMember) {
          continue;
        }

        const score = calculateTeamScore([firstMember, secondMember, thirdMember]);
        if (!best || score.score > best.score) {
          best = score;
        }
      }
    }
  }

  return best;
}
