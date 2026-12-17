import { describe, expect, it } from "vitest";
import {
  calculateTeamScore,
  calculateTopicStrength,
  findBestTeam,
  type TeamScoringMember,
} from "../src/modules/teamBuilder/computation.js";

function member(
  id: string,
  cfRating: number | null,
  strengths: Record<string, number>,
): TeamScoringMember {
  return {
    id,
    displayName: id.toUpperCase(),
    cfRating,
    strengths: Object.entries(strengths).map(([tag, strength]) => ({ tag, strength })),
  };
}

describe("team builder computation", () => {
  it("builds strength from Analytics solve rate and attempted count", () => {
    expect(calculateTopicStrength(5, 0.5)).toBe(0.25);
    expect(calculateTopicStrength(10, 0.5)).toBe(0.5);
    expect(calculateTopicStrength(20, 0.5)).toBe(0.5);
    expect(calculateTopicStrength(10, 0)).toBe(0);
  });

  it("applies the exact coverage, overlap, spread, and score formula over the tag union", () => {
    const result = calculateTeamScore([
      member("a", 2000, { graphs: 1, dp: 0.5, math: 0.2 }),
      member("b", 1500, { graphs: 0.25, dp: 0.1, math: 0.8 }),
      member("c", 1000, { dp: 0.5, math: 0.2, greedy: 0.4 }),
    ]);

    expect(result.coverage).toBeCloseTo(0.675);
    expect(result.overlap).toBeCloseTo(0.075);
    expect(result.spread).toBe(1);
    expect(result.score).toBeCloseTo(39);
    expect(result.contributions).toEqual([
      { memberId: "a", tag: "graphs", exclusive: false },
      { memberId: "b", tag: "math", exclusive: false },
      { memberId: "c", tag: "greedy", exclusive: true },
    ]);
    expect(result.reason).toContain("A's strongest shared topic is graphs.");
    expect(result.reason).toContain("C strengthens greedy, which the other members lack.");
  });

  it("counts null ratings as zero and clamps the score to zero", () => {
    const result = calculateTeamScore([
      member("a", 5000, {}),
      member("b", 1000, {}),
      member("c", null, {}),
    ]);

    expect(result.spread).toBe(5);
    expect(result.score).toBe(0);
  });

  it("brute-forces every trio, keeps deterministic tie order, and handles insufficient candidates", () => {
    const a = member("a", 1500, { graphs: 1 });
    const b = member("b", 1500, { graphs: 1 });
    const c = member("c", 1500, { graphs: 1 });
    const d = member("d", 1500, { graphs: 1, dp: 1, math: 1 });

    const best = findBestTeam([a, b, c, d]);
    expect(best?.members.map((teamMember) => teamMember.id)).toEqual(["a", "b", "d"]);
    expect(best?.coverage).toBe(1);
    expect(best?.overlap).toBeCloseTo(1 / 3);
    expect(best?.score).toBeCloseTo(100 * (0.6 + 0.2 * (2 / 3)));
    expect(findBestTeam([a, b])).toBeNull();
  });
});
