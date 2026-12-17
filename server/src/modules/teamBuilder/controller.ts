import type { Request, Response } from "express";
import { getAuth } from "../../common/middleware/authenticate.js";
import { sendData } from "../../common/utils/response.js";
import { getTeamCandidates, scoreTeam, suggestTeam } from "./service.js";
import type { TeamScoreInput } from "./schemas.js";

export async function candidates(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getTeamCandidates(auth.userId, req.params.id as string));
}

export async function score(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(
    res,
    await scoreTeam(auth.userId, req.params.id as string, req.body as TeamScoreInput),
  );
}

export async function suggestion(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await suggestTeam(auth.userId, req.params.id as string));
}
