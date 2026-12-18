import type { Request, Response } from "express";
import { getAuth } from "../../common/middleware/authenticate.js";
import { sendData } from "../../common/utils/response.js";
import type { AnalyticsActivityQueryInput } from "./schemas.js";
import {
  getMyActivity,
  getMyAnalytics,
  getMyRatingHistory,
  getUserAnalytics,
} from "./service.js";

export async function me(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getMyAnalytics(auth.userId));
}

export async function activity(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  const query = res.locals.query as AnalyticsActivityQueryInput;
  sendData(res, await getMyActivity(auth.userId, query.limit));
}

export async function ratingHistory(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getMyRatingHistory(auth.userId));
}

export async function userAnalytics(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getUserAnalytics(auth.userId, req.params.id as string));
}
