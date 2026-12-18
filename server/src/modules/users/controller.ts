import type { Request, Response } from "express";
import { sendData } from "../../common/utils/response.js";
import { getAuth } from "../../common/middleware/authenticate.js";
import type { ChallengeInput, UpdateProfileInput } from "./schemas.js";
import {
  getSyncStatus,
  issueChallenge,
  startSync,
  updateProfile as updateProfileService,
  verifyHandle,
} from "./service.js";

export async function updateProfile(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await updateProfileService(auth.userId, req.body as UpdateProfileInput));
}

export async function challenge(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await issueChallenge(auth.userId, req.body as ChallengeInput), 201);
}

export async function verify(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await verifyHandle(auth.userId));
}

export async function syncStart(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await startSync(auth.userId), 202);
}

export async function syncStatus(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getSyncStatus(auth.userId));
}
