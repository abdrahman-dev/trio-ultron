import { toTrioVerdict, type TrioVerdict } from "../../integrations/codeforces/verdicts.js";

export const MINIMUM_ATTEMPTED_PROBLEMS = 3;
export const TOP_TAG_COUNT = 3;

export interface AnalyticsSubmission {
  problemId: string;
  verdict: string;
  tags: readonly string[];
}

export type NonAcVerdict = Exclude<TrioVerdict, "AC">;
export type ChartVerdict = Exclude<NonAcVerdict, "CE" | "OTHER">;
export type VerdictShares = Record<ChartVerdict, number>;
export type VerdictCounts = Record<NonAcVerdict, number>;

export interface TopicStats {
  tag: string;
  attempted: number;
  solved: number;
  solveRate: number;
  verdictShares: VerdictShares;
  verdictCounts: VerdictCounts;
  weakness: number | null;
  isWeak: boolean;
  isStrong: boolean;
  enoughData: boolean;
}

export interface AnalyticsComputation {
  topics: TopicStats[];
  weakTags: TopicStats[];
  strongTags: TopicStats[];
}

interface TagAccumulator {
  attemptedProblems: Set<string>;
  solvedProblems: Set<string>;
  submissionCount: number;
  failedSubmissionCount: number;
  verdictCounts: VerdictCounts;
}

function emptyVerdictCounts(): VerdictCounts {
  return { WA: 0, TLE: 0, RTE: 0, MLE: 0, CE: 0, OTHER: 0 };
}

function compareTags(left: TopicStats, right: TopicStats): number {
  return left.tag.localeCompare(right.tag);
}

function compareWeaknessDescending(left: TopicStats, right: TopicStats): number {
  if (left.weakness === null || right.weakness === null) {
    if (left.weakness !== right.weakness) {
      return left.weakness === null ? 1 : -1;
    }
    return compareTags(left, right);
  }

  return right.weakness - left.weakness || compareTags(left, right);
}

export function computeAnalytics(
  submissions: readonly AnalyticsSubmission[],
): AnalyticsComputation {
  const tags = new Map<string, TagAccumulator>();

  for (const submission of submissions) {
    const verdict = toTrioVerdict(submission.verdict);

    for (const tag of new Set(submission.tags)) {
      let accumulator = tags.get(tag);
      if (!accumulator) {
        accumulator = {
          attemptedProblems: new Set<string>(),
          solvedProblems: new Set<string>(),
          submissionCount: 0,
          failedSubmissionCount: 0,
          verdictCounts: emptyVerdictCounts(),
        };
        tags.set(tag, accumulator);
      }

      accumulator.attemptedProblems.add(submission.problemId);
      accumulator.submissionCount += 1;

      if (verdict === "AC") {
        accumulator.solvedProblems.add(submission.problemId);
      } else {
        accumulator.failedSubmissionCount += 1;
        accumulator.verdictCounts[verdict] += 1;
      }
    }
  }

  const topics = [...tags.entries()].map(([tag, accumulator]): TopicStats => {
    const attempted = accumulator.attemptedProblems.size;
    const solved = accumulator.solvedProblems.size;
    const solveRate = solved / attempted;
    const failShare = accumulator.failedSubmissionCount / accumulator.submissionCount;
    const enoughData = attempted >= MINIMUM_ATTEMPTED_PROBLEMS;
    const verdictShares: VerdictShares = { WA: 0, TLE: 0, RTE: 0, MLE: 0 };
    const chartVerdictCount =
      accumulator.verdictCounts.WA +
      accumulator.verdictCounts.TLE +
      accumulator.verdictCounts.RTE +
      accumulator.verdictCounts.MLE;

    for (const verdict of Object.keys(verdictShares) as ChartVerdict[]) {
      verdictShares[verdict] =
        chartVerdictCount === 0
          ? 0
          : accumulator.verdictCounts[verdict] / chartVerdictCount;
    }

    return {
      tag,
      attempted,
      solved,
      solveRate,
      verdictShares,
      verdictCounts: { ...accumulator.verdictCounts },
      weakness: enoughData ? 0.6 * (1 - solveRate) + 0.4 * failShare : null,
      isWeak: false,
      isStrong: false,
      enoughData,
    };
  });

  const scoredTopics = topics.filter((topic) => topic.weakness !== null);
  const weakTags = [...scoredTopics]
    .sort(compareWeaknessDescending)
    .slice(0, TOP_TAG_COUNT);
  const strongTags = [...scoredTopics]
    .sort(
      (left, right) =>
        (left.weakness ?? Number.POSITIVE_INFINITY) -
          (right.weakness ?? Number.POSITIVE_INFINITY) || compareTags(left, right),
    )
    .slice(0, TOP_TAG_COUNT);
  const weakTagNames = new Set(weakTags.map((topic) => topic.tag));
  const strongTagNames = new Set(strongTags.map((topic) => topic.tag));

  for (const topic of topics) {
    topic.isWeak = weakTagNames.has(topic.tag);
    topic.isStrong = strongTagNames.has(topic.tag);
  }

  topics.sort(compareWeaknessDescending);

  return { topics, weakTags, strongTags };
}
