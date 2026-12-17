export const coachingKeys = {
  groups: ["coaching", "groups"] as const,
  group: (groupId: string) => ["coaching", "group", groupId] as const,
  plans: (groupId: string) => ["coaching", "plans", groupId] as const,
  progress: (planId: string) => ["coaching", "progress", planId] as const,
  plan: (planId: string) => ["coaching", "plan", planId] as const,
  assignedTasks: (lastSyncedAt: string | null) =>
    ["coaching", "assignedTasks", lastSyncedAt] as const,
};
