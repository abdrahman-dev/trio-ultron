export interface TopicStats {
  attempted: number;
  solved: number;
  submissions: number;
  failed: number;
}

export interface CodeforcesProfile {
  handle: string;
  rating: number | null;
  maxRating: number | null;
  rank: string | null;
  solved: number;
  topics: Record<string, TopicStats>;
}

export type CodeforcesErrorCode = "network" | "notfound";

export class CodeforcesRequestError extends Error {
  constructor(public readonly code: CodeforcesErrorCode) {
    super(code);
    this.name = "CodeforcesRequestError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

let lastRequestAt = 0;
let requestQueue: Promise<void> = Promise.resolve();

async function waitForCodeforcesSlot() {
  const previous = requestQueue;
  let release: () => void = () => undefined;
  requestQueue = new Promise<void>((resolve) => {
    release = resolve;
  });
  await previous;
  const delay = Math.max(0, 2000 - (Date.now() - lastRequestAt));
  if (delay > 0) await new Promise<void>((resolve) => window.setTimeout(resolve, delay));
  lastRequestAt = Date.now();
  release();
}

async function getJson(url: string): Promise<unknown> {
  await waitForCodeforcesSlot();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12_000);

  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new CodeforcesRequestError("network");
    return await response.json() as unknown;
  } catch (error: unknown) {
    if (error instanceof CodeforcesRequestError) throw error;
    throw new CodeforcesRequestError("network");
  } finally {
    window.clearTimeout(timeout);
  }
}

function unwrapEnvelope(payload: unknown): unknown {
  if (!isRecord(payload)) throw new CodeforcesRequestError("network");
  if (payload.status === "FAILED") {
    const comment = typeof payload.comment === "string" ? payload.comment : "";
    throw new CodeforcesRequestError(/limit|timeout|unavailable/i.test(comment) ? "network" : "notfound");
  }
  if (payload.status !== "OK") throw new CodeforcesRequestError("network");
  return payload.result;
}

function optionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export async function fetchCodeforcesProfile(rawHandle: string): Promise<CodeforcesProfile> {
  const handle = rawHandle.trim();
  const query = encodeURIComponent(handle);
  const infoResult = unwrapEnvelope(
    await getJson(`https://codeforces.com/api/user.info?handles=${query}&checkHistoricHandles=false&lang=en`),
  );
  const info = Array.isArray(infoResult) && isRecord(infoResult[0]) ? infoResult[0] : null;
  if (!info || typeof info.handle !== "string") throw new CodeforcesRequestError("notfound");

  const submissionsResult = unwrapEnvelope(
    await getJson(`https://codeforces.com/api/user.status?handle=${query}&from=1&count=3000&lang=en`),
  );
  if (!Array.isArray(submissionsResult)) throw new CodeforcesRequestError("network");

  const solvedProblems = new Set<string>();
  const attemptedByTag = new Map<string, Set<string>>();
  const solvedByTag = new Map<string, Set<string>>();
  const submissionsByTag = new Map<string, number>();
  const failedByTag = new Map<string, number>();

  submissionsResult.forEach((value) => {
    if (!isRecord(value) || !isRecord(value.problem)) return;
    const problem = value.problem;
    if (typeof problem.contestId !== "number" || typeof problem.index !== "string") return;
    const problemKey = `${problem.contestId}${problem.index}`;
    const verdict = typeof value.verdict === "string" ? value.verdict : "";
    const tags = Array.isArray(problem.tags)
      ? problem.tags.filter((tag): tag is string => typeof tag === "string")
      : [];

    if (verdict === "OK") solvedProblems.add(problemKey);
    tags.forEach((tag) => {
      const attempted = attemptedByTag.get(tag) ?? new Set<string>();
      const solved = solvedByTag.get(tag) ?? new Set<string>();
      attempted.add(problemKey);
      if (verdict === "OK") solved.add(problemKey);
      attemptedByTag.set(tag, attempted);
      solvedByTag.set(tag, solved);
      submissionsByTag.set(tag, (submissionsByTag.get(tag) ?? 0) + 1);
      if (verdict !== "OK") failedByTag.set(tag, (failedByTag.get(tag) ?? 0) + 1);
    });
  });

  const topics: Record<string, TopicStats> = {};
  attemptedByTag.forEach((attempted, tag) => {
    topics[tag] = {
      attempted: attempted.size,
      solved: solvedByTag.get(tag)?.size ?? 0,
      submissions: submissionsByTag.get(tag) ?? 0,
      failed: failedByTag.get(tag) ?? 0,
    };
  });

  return {
    handle: info.handle,
    rating: optionalNumber(info.rating),
    maxRating: optionalNumber(info.maxRating),
    rank: typeof info.rank === "string" ? info.rank : null,
    solved: solvedProblems.size,
    topics,
  };
}

function sampleTopic(solved: number): TopicStats {
  const attempted = Math.max(3, Math.round(solved / 0.7));
  return { attempted, solved, submissions: attempted * 2, failed: attempted };
}

const SAMPLE_SOLVED: Record<string, number> = {
  graphs: 46,
  dp: 31,
  greedy: 58,
  math: 40,
  implementation: 70,
  "data structures": 22,
  "binary search": 18,
  strings: 15,
  trees: 12,
  "constructive algorithms": 9,
};

export const SAMPLE_PROFILE: CodeforcesProfile = {
  handle: "sample_user",
  rating: 1480,
  maxRating: 1520,
  rank: "specialist",
  solved: 312,
  topics: Object.fromEntries(
    Object.entries(SAMPLE_SOLVED).map(([tag, solved]) => [tag, sampleTopic(solved)]),
  ),
};

export function formatTopic(topic: string) {
  if (topic === "dp") return "Dynamic programming";
  const normalized = topic.startsWith("*") ? topic.slice(1) : topic;
  return normalized.replace(/^./, (letter) => letter.toUpperCase());
}

export function weaknessScore(stats: TopicStats) {
  const solveRate = stats.solved / stats.attempted;
  const failShare = stats.submissions > 0 ? stats.failed / stats.submissions : 0;
  return 0.6 * (1 - solveRate) + 0.4 * failShare;
}

function topicStrength(stats: TopicStats | undefined) {
  if (!stats || stats.attempted === 0) return 0;
  return (stats.solved / stats.attempted) * Math.min(1, stats.attempted / 10);
}

export interface TeamScore {
  score: number;
  strongestTag: string;
  focusTag: string;
}

export function calculateTeamScore(profiles: CodeforcesProfile[]): TeamScore {
  const tags = [...new Set(profiles.flatMap((profile) => Object.keys(profile.topics)))];
  const coverageByTag = tags.map((tag) => ({
    tag,
    coverage: Math.max(...profiles.map((profile) => topicStrength(profile.topics[tag]))),
  }));
  const coverage = coverageByTag.reduce((sum, item) => sum + item.coverage, 0) / Math.max(tags.length, 1);
  const overlap = tags.reduce(
    (sum, tag) => sum + Math.min(...profiles.map((profile) => topicStrength(profile.topics[tag]))),
    0,
  ) / Math.max(tags.length, 1);
  const ratings = profiles.map((profile) => profile.rating ?? 800);
  const spread = ratings.length > 0 ? (Math.max(...ratings) - Math.min(...ratings)) / 1000 : 0;
  const score = 100 * (0.6 * coverage + 0.2 * (1 - overlap) - 0.2 * Math.min(spread, 1));
  const sortedCoverage = [...coverageByTag].sort((a, b) => b.coverage - a.coverage);
  const displayCoverage = sortedCoverage.filter(({ tag }) => !tag.startsWith("*"));

  return {
    score: Math.max(0, Math.min(100, score)),
    strongestTag: displayCoverage[0]?.tag ?? sortedCoverage[0]?.tag ?? "graphs",
    focusTag: displayCoverage.at(-1)?.tag ?? sortedCoverage.at(-1)?.tag ?? "graphs",
  };
}
