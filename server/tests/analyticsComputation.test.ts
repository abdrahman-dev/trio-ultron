import { describe, expect, it } from "vitest";
import {
  computeAnalytics,
  MINIMUM_ATTEMPTED_PROBLEMS,
  type AnalyticsSubmission,
} from "../src/modules/analytics/computation.js";

function submission(
  problemId: string,
  verdict: string,
  tags: string[] = ["graphs"],
): AnalyticsSubmission {
  return { problemId, verdict, tags };
}

describe("analytics computation", () => {
  it("counts unique problems and computes every verdict share and the exact weakness formula", () => {
    const result = computeAnalytics([
      submission("g1", "OK"),
      submission("g1", "OK"),
      submission("g2", "WRONG_ANSWER"),
      submission("g2", "TIME_LIMIT_EXCEEDED"),
      submission("g3", "RUNTIME_ERROR"),
      submission("g3", "MEMORY_LIMIT_EXCEEDED"),
      submission("g3", "COMPILATION_ERROR"),
      submission("g3", "FAILED"),
      submission("m1", "OK", ["math"]),
      submission("m2", "OK", ["math"]),
      submission("m3", "OK", ["math"]),
      submission("d1", "OK", ["dp"]),
      submission("d2", "WRONG_ANSWER", ["dp"]),
    ]);

    const graphs = result.topics.find((topic) => topic.tag === "graphs");
    expect(graphs).toMatchObject({
      attempted: 3,
      solved: 1,
      enoughData: true,
      isWeak: true,
      isStrong: true,
    });
    expect(graphs?.solveRate).toBeCloseTo(1 / 3);
    expect(graphs?.weakness).toBeCloseTo(0.6 * (1 - 1 / 3) + 0.4 * (6 / 8));
    expect(graphs?.verdictShares).toEqual({
      WA: 1 / 4,
      TLE: 1 / 4,
      RTE: 1 / 4,
      MLE: 1 / 4,
    });
    expect(
      (graphs?.verdictShares.WA ?? 0) +
        (graphs?.verdictShares.TLE ?? 0) +
        (graphs?.verdictShares.RTE ?? 0) +
        (graphs?.verdictShares.MLE ?? 0),
    ).toBeCloseTo(1);
    expect(graphs?.verdictCounts).toEqual({ WA: 1, TLE: 1, RTE: 1, MLE: 1, CE: 1, OTHER: 1 });

    const math = result.topics.find((topic) => topic.tag === "math");
    expect(math).toMatchObject({
      attempted: 3,
      solved: 3,
      solveRate: 1,
      weakness: 0,
      isWeak: true,
      isStrong: true,
      enoughData: true,
    });
    expect(result.weakTags.map((topic) => topic.tag)).toEqual(["graphs", "math"]);
    expect(result.strongTags.map((topic) => topic.tag)).toEqual(["math", "graphs"]);
  });

  it("returns null weakness and no badges below the three-problem threshold", () => {
    const result = computeAnalytics([
      submission("p1", "OK"),
      submission("p2", "WRONG_ANSWER"),
    ]);

    expect(MINIMUM_ATTEMPTED_PROBLEMS).toBe(3);
    expect(result.topics).toHaveLength(1);
    expect(result.topics[0]).toMatchObject({
      tag: "graphs",
      attempted: 2,
      solved: 1,
      weakness: null,
      isWeak: false,
      isStrong: false,
      enoughData: false,
    });
    expect(result.weakTags).toEqual([]);
    expect(result.strongTags).toEqual([]);
  });

  it("returns zero chart shares and separate counts when only CE and OTHER exist", () => {
    const result = computeAnalytics([
      submission("p1", "COMPILATION_ERROR"),
      submission("p2", "FAILED"),
    ]);

    expect(result.topics[0]?.verdictShares).toEqual({ WA: 0, TLE: 0, RTE: 0, MLE: 0 });
    expect(result.topics[0]?.verdictCounts).toEqual({
      WA: 0,
      TLE: 0,
      RTE: 0,
      MLE: 0,
      CE: 1,
      OTHER: 1,
    });
  });

  it("counts a multi-tag problem once per tag and de-duplicates repeated catalogue tags", () => {
    const result = computeAnalytics([
      submission("p1", "OK", ["graphs", "graphs", "dp"]),
      submission("p2", "WRONG_ANSWER", ["graphs"]),
    ]);

    expect(result.topics.find((topic) => topic.tag === "graphs")).toMatchObject({
      attempted: 2,
      solved: 1,
    });
    expect(result.topics.find((topic) => topic.tag === "dp")).toMatchObject({
      attempted: 1,
      solved: 1,
    });
  });

  it("returns empty analytics for a user with zero submissions", () => {
    expect(computeAnalytics([])).toEqual({ topics: [], weakTags: [], strongTags: [] });
  });

  it("handles a user with submissions in only one tag", () => {
    const result = computeAnalytics([
      submission("p1", "OK", ["implementation"]),
      submission("p2", "WRONG_ANSWER", ["implementation"]),
      submission("p3", "TIME_LIMIT_EXCEEDED", ["implementation"]),
    ]);

    expect(result.topics).toHaveLength(1);
    expect(result.topics[0]).toMatchObject({
      tag: "implementation",
      attempted: 3,
      solved: 1,
      enoughData: true,
      isWeak: true,
      isStrong: true,
    });
    expect(result.topics[0]?.weakness).toBeCloseTo(0.6 * (1 - 1 / 3) + 0.4 * (2 / 3));
    expect(result.weakTags.map((topic) => topic.tag)).toEqual(["implementation"]);
    expect(result.strongTags.map((topic) => topic.tag)).toEqual(["implementation"]);
  });

  it("caps weak and strong lists at three with deterministic tag tie-breaking", () => {
    const tags = ["dp", "graphs", "math", "greedy"];
    const submissions = tags.flatMap((tag, tagIndex) =>
      [1, 2, 3].flatMap((problemNumber) => {
        const problemId = `${tag}-${problemNumber}`;
        const rows = [submission(problemId, "OK", [tag])];
        if (problemNumber <= tagIndex) {
          rows.push(submission(problemId, "WRONG_ANSWER", [tag]));
        }
        return rows;
      }),
    );

    const result = computeAnalytics(submissions);
    expect(result.weakTags.map((topic) => topic.tag)).toEqual(["greedy", "math", "graphs"]);
    expect(result.strongTags.map((topic) => topic.tag)).toEqual(["dp", "graphs", "math"]);
  });
});
