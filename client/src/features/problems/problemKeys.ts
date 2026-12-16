import type { ProblemFilters } from "./api";

export const problemKeys = {
  tags: ["problems", "tags"] as const,
  recommended: ["problems", "recommended"] as const,
  list: (filters: ProblemFilters, page: number) =>
    ["problems", "list", filters, page] as const,
};
