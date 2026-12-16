import { describe, expect, it } from "vitest";
import {
  effectiveRating,
  recommendationScore,
} from "../src/modules/problems/recommendation.js";

describe("problem recommendations", () => {
  it("rounds the stored rating to the nearest 100 and defaults unrated users to 800", () => {
    expect(effectiveRating(null)).toBe(800);
    expect(effectiveRating(1249)).toBe(1200);
    expect(effectiveRating(1250)).toBe(1300);
  });

  it("sums matching weakness and subtracts the exact rating-distance penalty", () => {
    expect(recommendationScore(1500, 1200, [0.7, 0.4])).toBeCloseTo(0.1);
    expect(recommendationScore(1100, 1200, [0.7, 0.4])).toBeCloseTo(0.1);
  });
});
