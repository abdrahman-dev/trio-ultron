export function effectiveRating(cfRating: number | null): number {
  return Math.round((cfRating ?? 800) / 100) * 100;
}

export function recommendationScore(
  problemRating: number,
  userRating: number,
  matchingWeaknesses: readonly number[],
): number {
  const weaknessSum = matchingWeaknesses.reduce((sum, weakness) => sum + weakness, 0);
  return weaknessSum - Math.abs(problemRating - (userRating + 100)) / 200;
}
