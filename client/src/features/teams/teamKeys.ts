export const teamKeys = {
  all: ["teams"] as const,
  candidates: (groupId: string) => ["teams", "candidates", groupId] as const,
};
