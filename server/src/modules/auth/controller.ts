import type { Request, Response } from "express";
import { sendData } from "../../common/utils/response.js";
import {
  clearSessionCookie,
  readSessionToken,
  setSessionCookie,
} from "../../common/utils/sessionCookie.js";
import { getAuth } from "../../common/middleware/authenticate.js";
import type { ChangePasswordInput, LoginInput, RegisterInput } from "./schemas.js";
import {
  changeUserPassword,
  loginUser,
  logoutSession,
  registerUser,
} from "./service.js";

const REGISTER_MESSAGE = "Account created. Log in to continue.";

export async function register(req: Request, res: Response): Promise<void> {
  await registerUser(req.body as RegisterInput);
  res.set("Cache-Control", "no-store");
  sendData(res, { message: REGISTER_MESSAGE }, 201);
}

export async function login(req: Request, res: Response): Promise<void> {
  const existingSessionToken = readSessionToken(req);
  const result = await loginUser(req.body as LoginInput, existingSessionToken);
  setSessionCookie(res, result.token);
  res.set("Cache-Control", "no-store");
  sendData(res, result.user);
}

export async function logout(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  await logoutSession(auth.sessionId);
  clearSessionCookie(res);
  res.set("Cache-Control", "no-store");
  sendData(res, { loggedOut: true });
}

export async function me(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, auth.user);
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  const result = await changeUserPassword(auth.userId, req.body as ChangePasswordInput);
  setSessionCookie(res, result.token);
  res.set("Cache-Control", "no-store");
  sendData(res, result.user);
}
