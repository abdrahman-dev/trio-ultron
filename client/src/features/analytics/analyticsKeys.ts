export const analyticsKeys = {
  me: ["analytics", "me"] as const,
  activity: (limit: number) => ["analytics", "me", "activity", limit] as const,
  ratingHistory: ["analytics", "me", "rating-history"] as const,
};
