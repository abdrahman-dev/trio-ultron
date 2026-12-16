import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/database/index.js";
import { importProblemCatalogue } from "../src/modules/problems/catalogue.js";
import type { CodeforcesApiClient } from "../src/modules/users/service.js";

const contestIds = [1_800_000_001, 1_800_000_002, 1_800_000_003, 1_800_000_004];

function fakeClient(problems: unknown[], calls: string[] = []): CodeforcesApiClient {
  const get = async (
    method: string,
    schema: { parse: (value: unknown) => unknown },
  ): Promise<unknown> => {
    calls.push(method);
    return schema.parse({ problems, problemStatistics: [] });
  };
  return { get } as unknown as CodeforcesApiClient;
}

afterAll(async () => {
  await prisma.catalogueImport.deleteMany({
    where: { startedAt: { gte: new Date("2090-01-01T00:00:00.000Z") } },
  });
  await prisma.problem.deleteMany({ where: { cfContestId: { in: contestIds } } });
  await prisma.$disconnect();
});

describe("problem catalogue import", () => {
  it("upserts valid problems, skips missing contest ids, and never deletes existing rows", async () => {
    const existing = await prisma.problem.create({
      data: {
        cfContestId: contestIds[0] as number,
        cfIndex: "A",
        name: "Old name",
        rating: 800,
        tags: ["old"],
        url: `https://codeforces.com/problemset/problem/${contestIds[0]}/A`,
      },
    });
    const unrelated = await prisma.problem.create({
      data: {
        cfContestId: contestIds[1] as number,
        cfIndex: "B",
        name: "Unrelated",
        rating: 900,
        tags: ["math"],
        url: `https://codeforces.com/problemset/problem/${contestIds[1]}/B`,
      },
    });

    const result = await importProblemCatalogue({
      now: new Date("2098-01-01T12:00:00.000Z"),
      client: fakeClient([
        { contestId: contestIds[0], index: "A", name: "New name", rating: 1000, tags: ["graphs"] },
        { index: "X", name: "No contest", rating: 700, tags: [] },
        { contestId: contestIds[2], index: "C", name: "New problem", tags: ["dp"] },
      ]),
    });

    expect(result).toMatchObject({ imported: 2, skipped: 1 });
    const updated = await prisma.problem.findUniqueOrThrow({ where: { id: existing.id } });
    expect(updated).toMatchObject({ name: "New name", rating: 1000, tags: ["graphs"] });
    expect(await prisma.problem.findUnique({ where: { id: unrelated.id } })).not.toBeNull();
    expect(await prisma.problem.findFirst({
      where: { cfContestId: contestIds[2], cfIndex: "C" },
    })).toMatchObject({ name: "New problem", rating: null });
  });

  it("refuses a second completed import on the same UTC day unless forced", async () => {
    const calls: string[] = [];
    const client = fakeClient([
      { contestId: contestIds[3], index: "A", name: "Daily problem", rating: 1200, tags: ["math"] },
    ], calls);
    const now = new Date("2098-02-01T12:00:00.000Z");

    await importProblemCatalogue({ now, client });
    await expect(importProblemCatalogue({ now, client })).rejects.toThrow(
      "Catalogue already imported today. Use --force to import again.",
    );
    expect(calls).toEqual(["problemset.problems"]);

    await importProblemCatalogue({ now, client, force: true });
    expect(calls).toEqual(["problemset.problems", "problemset.problems"]);
    expect(await prisma.catalogueImport.count({
      where: { startedAt: { gte: new Date("2098-02-01T00:00:00.000Z"), lt: new Date("2098-02-02T00:00:00.000Z") }, finishedAt: { not: null } },
    })).toBe(2);
  });

  it("allows an immediate retry after a failed import", async () => {
    const now = new Date("2098-03-01T12:00:00.000Z");
    const failingClient = {
      get: async (): Promise<never> => {
        throw new Error("Codeforces unavailable");
      },
    } as unknown as CodeforcesApiClient;

    await expect(importProblemCatalogue({ now, client: failingClient })).rejects.toThrow(
      "Codeforces unavailable",
    );
    const result = await importProblemCatalogue({
      now,
      client: fakeClient([
        { contestId: contestIds[0], index: "A", name: "Retry update", rating: 1100, tags: ["dp"] },
      ]),
    });

    expect(result.imported).toBe(1);
    expect(await prisma.catalogueImport.count({
      where: { startedAt: { gte: new Date("2098-03-01T00:00:00.000Z"), lt: new Date("2098-03-02T00:00:00.000Z") }, finishedAt: { not: null } },
    })).toBe(1);
  });
});
