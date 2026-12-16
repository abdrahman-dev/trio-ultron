import type { Request, Response } from "express";
import { getAuth } from "../../common/middleware/authenticate.js";
import { sendData, sendPaginated } from "../../common/utils/response.js";
import {
  getProblemDetails,
  getRecommendedProblems,
  listProblems,
  listProblemTags,
} from "./service.js";
import type { ProblemListQueryInput, RecommendationQueryInput } from "./schemas.js";

export async function list(_req: Request, res: Response): Promise<void> {
  sendPaginated(res, await listProblems(res.locals.query as ProblemListQueryInput));
}

export async function details(req: Request, res: Response): Promise<void> {
  sendData(res, await getProblemDetails(req.params.id as string));
}

export async function tags(_req: Request, res: Response): Promise<void> {
  sendData(res, await listProblemTags());
}

export async function recommended(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  const query = res.locals.query as RecommendationQueryInput;
  sendData(res, await getRecommendedProblems(auth.userId, query.limit));
}
