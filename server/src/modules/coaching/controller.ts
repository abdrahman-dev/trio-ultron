import type { Request, Response } from "express";
import { sendData } from "../../common/utils/response.js";
import { getAuth } from "../../common/middleware/authenticate.js";
import type {
  AddMemberInput,
  AssignTasksInput,
  CreateGroupInput,
  CreatePlanInput,
} from "./schemas.js";
import {
  addMemberToGroup,
  assignPlanTasks,
  createGroup,
  createTrainingPlan,
  getGroupDetails,
  getPlanProgress,
  getStudentPlanDetails,
  listGroups,
  listTrainingPlans,
  removeMemberFromGroup,
} from "./service.js";

export async function create(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  const group = await createGroup(auth.userId, req.body as CreateGroupInput);
  sendData(res, group, 201);
}

export async function list(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await listGroups(auth.userId));
}

export async function details(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getGroupDetails(auth.userId, req.params.id as string));
}

export async function addMember(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  const member = await addMemberToGroup(
    auth.userId,
    req.params.id as string,
    req.body as AddMemberInput,
  );
  sendData(res, member, 201);
}

export async function removeMember(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(
    res,
    await removeMemberFromGroup(auth.userId, req.params.id as string, req.params.userId as string),
  );
}

export async function createPlan(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  const plan = await createTrainingPlan(
    auth.userId,
    req.params.id as string,
    req.body as CreatePlanInput,
  );
  sendData(res, plan, 201);
}

export async function listPlans(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await listTrainingPlans(auth.userId, req.params.id as string));
}

export async function assignTasks(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  const tasks = await assignPlanTasks(
    auth.userId,
    req.params.id as string,
    req.body as AssignTasksInput,
  );
  sendData(res, tasks, 201);
}

export async function studentPlan(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getStudentPlanDetails(auth.userId, req.params.id as string));
}

export async function progress(req: Request, res: Response): Promise<void> {
  const auth = getAuth(req);
  sendData(res, await getPlanProgress(auth.userId, req.params.id as string));
}
