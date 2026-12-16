import type { Request, Response } from "express";
import { getAuth } from "../../common/middleware/authenticate.js";
import { sendData } from "../../common/utils/response.js";
import { getMyAnalytics, getUserAnalytics } from "./service.js";

export async function me(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getMyAnalytics(auth.userId));
}

export async function userAnalytics(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getUserAnalytics(auth.userId, req.params.id as string));
}
