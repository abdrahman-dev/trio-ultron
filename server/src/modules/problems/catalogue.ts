import { prisma } from "../../database/index.js";
import { ConflictError } from "../../common/errors/index.js";
import { codeforces } from "../../integrations/codeforces/client.js";
import { cfProblemsetResultSchema } from "../../integrations/codeforces/schemas.js";
import type { CodeforcesApiClient } from "../users/service.js";

const IMPORT_BATCH_SIZE = 500;

export interface CatalogueImportOptions {
  force?: boolean;
  now?: Date;
  client?: CodeforcesApiClient;
}

export interface CatalogueImportResult {
  imported: number;
  skipped: number;
  startedAt: string;
}

function utcDayBounds(now: Date): { start: Date; end: Date } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start, end };
}

export async function importProblemCatalogue(
  options: CatalogueImportOptions = {},
): Promise<CatalogueImportResult> {
  const now = options.now ?? new Date();
  const client = options.client ?? codeforces;
  const { start, end } = utcDayBounds(now);

  if (!options.force) {
    const completedImport = await prisma.catalogueImport.findFirst({
      where: { startedAt: { gte: start, lt: end }, finishedAt: { not: null } },
      select: { id: true },
    });

    if (completedImport) {
      throw new ConflictError("Catalogue already imported today. Use --force to import again.");
    }
  }

  const run = await prisma.catalogueImport.create({ data: { startedAt: now } });

  try {
    const result = await client.get("problemset.problems", cfProblemsetResultSchema);
    const problems = result.problems.flatMap((problem) => {
      if (problem.contestId === undefined) {
        console.warn("Skipping Codeforces problem without contestId", {
          index: problem.index,
          name: problem.name,
        });
        return [];
      }

      return [{ ...problem, contestId: problem.contestId }];
    });
    const skipped = result.problems.length - problems.length;

    for (let offset = 0; offset < problems.length; offset += IMPORT_BATCH_SIZE) {
      const batch = problems.slice(offset, offset + IMPORT_BATCH_SIZE);
      await prisma.$transaction(
        batch.map((problem) =>
          prisma.problem.upsert({
            where: {
              cfContestId_cfIndex: {
                cfContestId: problem.contestId,
                cfIndex: problem.index,
              },
            },
            create: {
              cfContestId: problem.contestId,
              cfIndex: problem.index,
              name: problem.name,
              rating: problem.rating ?? null,
              tags: problem.tags,
              url: `https://codeforces.com/problemset/problem/${problem.contestId}/${problem.index}`,
            },
            update: {
              name: problem.name,
              rating: problem.rating ?? null,
              tags: problem.tags,
            },
          }),
        ),
      );
    }

    await prisma.catalogueImport.update({
      where: { id: run.id },
      data: { finishedAt: new Date(), problemCount: problems.length },
    });

    return { imported: problems.length, skipped, startedAt: run.startedAt.toISOString() };
  } catch (error) {
    await prisma.catalogueImport.deleteMany({ where: { id: run.id, finishedAt: null } });
    throw error;
  }
}
