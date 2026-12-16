export const TRIO_VERDICTS = ["AC", "WA", "TLE", "RTE", "MLE", "CE", "OTHER"] as const;

export type TrioVerdict = (typeof TRIO_VERDICTS)[number];

export function toTrioVerdict(codeforcesVerdict: string): TrioVerdict {
  switch (codeforcesVerdict) {
    case "OK":
      return "AC";
    case "WRONG_ANSWER":
      return "WA";
    case "TIME_LIMIT_EXCEEDED":
      return "TLE";
    case "RUNTIME_ERROR":
      return "RTE";
    case "MEMORY_LIMIT_EXCEEDED":
      return "MLE";
    case "COMPILATION_ERROR":
      return "CE";
    default:
      return "OTHER";
  }
}
