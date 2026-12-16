import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/database/index.js";
import { SESSION_COOKIE_NAME } from "../src/common/utils/sessionCookie.js";

const app = createApp();
const ORIGIN = "http://localhost:5173";
const RUN_ID = randomUUID();
const PASSWORD = "correct horse battery staple";
let emailCounter = 0;
const createdUserIds: string[] = [];
const createdProblemIds: string[] = [];
let submissionCounter = 0;

function testEmail(label: string): string {
  emailCounter += 1;
  return `${RUN_ID}-${label}-${emailCounter}@example.test`;
}

function mutationHeaders(): Record<string, string> {
  return {
    "X-Requested-With": "XMLHttpRequest",
    Origin: ORIGIN,
    "Content-Type": "application/json",
  };
}

function sessionCookie(res: request.Response): string {
  const header: unknown = res.headers["set-cookie"];
  const cookies = Array.isArray(header)
    ? header.filter((value): value is string => typeof value === "string")
    : typeof header === "string"
      ? [header]
      : [];
  const cookie = cookies.find((value) => value.startsWith(`${SESSION_COOKIE_NAME}=`));

  if (!cookie) {
    throw new Error("Expected a session cookie");
  }

  return cookie.split(";")[0] ?? cookie;
}

async function createAccount(
  label: string,
  displayName = "Test Student",
): Promise<{ email: string; cookie: string; id: string }> {
  const email = testEmail(label);
  const register = await request(app)
    .post("/api/v1/auth/register")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD, displayName });
  expect(register.status).toBe(201);

  const login = await request(app)
    .post("/api/v1/auth/login")
    .set(mutationHeaders())
    .send({ email, password: PASSWORD });
  expect(login.status).toBe(200);

  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  createdUserIds.push(user.id);

  return { email, cookie: sessionCookie(login), id: user.id };
}

async function createGroupAs(cookie: string, name = "Group A"): Promise<string> {
  const response = await request(app)
    .post("/api/v1/groups")
    .set(mutationHeaders())
    .set("Cookie", cookie)
    .send({ name, description: "Training group" });
  expect(response.status).toBe(201);
  return response.body.data.id as string;
}

afterAll(async () => {
  await prisma.trainingGroup.deleteMany({ where: { ownerId: { in: createdUserIds } } });
  await prisma.user.deleteMany({ where: { email: { startsWith: `${RUN_ID}-` } } });
  await prisma.problem.deleteMany({ where: { id: { in: createdProblemIds } } });
  await prisma.$disconnect();
});

describe("coaching group routes", () => {
  it("requires a session on every group route", async () => {
    const groupId = randomUUID();
    const userId = randomUUID();

    const responses = await Promise.all([
      request(app).get("/api/v1/groups"),
      request(app).post("/api/v1/groups").set(mutationHeaders()).send({ name: "No auth" }),
      request(app).get(`/api/v1/groups/${groupId}`),
      request(app)
        .post(`/api/v1/groups/${groupId}/members`)
        .set(mutationHeaders())
        .send({ email: "someone@example.test" }),
      request(app)
        .delete(`/api/v1/groups/${groupId}/members/${userId}`)
        .set(mutationHeaders()),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(401);
    }
  });

  it("creates a group with the owner as COACH and lists it only for members", async () => {
    const owner = await createAccount("owner", "Owner Coach");
    const outsider = await createAccount("outsider");

    const create = await request(app)
      .post("/api/v1/groups")
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ name: "  ICPC Prep  ", description: "  Weekly training  " });
    expect(create.status).toBe(201);
    expect(create.body.data).toMatchObject({
      name: "ICPC Prep",
      description: "Weekly training",
      role: "COACH",
      memberCount: 1,
    });

    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId: create.body.data.id, userId: owner.id } },
    });
    expect(membership?.role).toBe("COACH");

    const ownerList = await request(app)
      .get("/api/v1/groups")
      .set("Cookie", owner.cookie);
    expect(ownerList.status).toBe(200);
    expect(ownerList.body.data).toHaveLength(1);
    expect(ownerList.body.data[0].id).toBe(create.body.data.id);

    const outsiderList = await request(app)
      .get("/api/v1/groups")
      .set("Cookie", outsider.cookie);
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data).toHaveLength(0);
  });

  it("rejects mass assignment and invalid ids", async () => {
    const owner = await createAccount("mass-owner");

    const massAssignment = await request(app)
      .post("/api/v1/groups")
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ name: "Sneaky", ownerId: owner.id, role: "COACH" });
    expect(massAssignment.status).toBe(400);

    const invalidId = await request(app)
      .get("/api/v1/groups/not-a-uuid")
      .set("Cookie", owner.cookie);
    expect(invalidId.status).toBe(400);
  });

  it("returns 404 for non-members and 403 for students doing coach actions", async () => {
    const owner = await createAccount("authz-owner");
    const student = await createAccount("authz-student");
    const outsider = await createAccount("authz-outsider");
    const groupId = await createGroupAs(owner.cookie);

    const add = await request(app)
      .post(`/api/v1/groups/${groupId}/members`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ email: student.email });
    expect(add.status).toBe(201);

    const outsiderDetails = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Cookie", outsider.cookie);
    expect(outsiderDetails.status).toBe(404);

    const studentDetails = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Cookie", student.cookie);
    expect(studentDetails.status).toBe(200);
    expect(studentDetails.body.data.role).toBe("STUDENT");
    expect(studentDetails.body.data).not.toHaveProperty("members");

    const studentAdds = await request(app)
      .post(`/api/v1/groups/${groupId}/members`)
      .set(mutationHeaders())
      .set("Cookie", student.cookie)
      .send({ email: outsider.email });
    expect(studentAdds.status).toBe(403);

    const studentRemoves = await request(app)
      .delete(`/api/v1/groups/${groupId}/members/${owner.id}`)
      .set(mutationHeaders())
      .set("Cookie", student.cookie);
    expect(studentRemoves.status).toBe(403);
  });

  it("adds members by email, minimizes unverified members, and rejects duplicates", async () => {
    const owner = await createAccount("member-owner");
    const student = await createAccount("member-student", "Unverified Student");
    const groupId = await createGroupAs(owner.cookie);

    const unknown = await request(app)
      .post(`/api/v1/groups/${groupId}/members`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ email: "nobody@example.test" });
    expect(unknown.status).toBe(404);

    const add = await request(app)
      .post(`/api/v1/groups/${groupId}/members`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ email: `  ${student.email.toUpperCase()}  ` });
    expect(add.status).toBe(201);
    expect(add.body.data).toEqual({
      id: student.id,
      displayName: "Unverified Student",
      verified: false,
    });

    const duplicate = await request(app)
      .post(`/api/v1/groups/${groupId}/members`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ email: student.email });
    expect(duplicate.status).toBe(409);

    const details = await request(app)
      .get(`/api/v1/groups/${groupId}`)
      .set("Cookie", owner.cookie);
    expect(details.status).toBe(200);
    expect(details.body.data.memberCount).toBe(2);
    expect(details.body.data.members).toEqual([
      expect.objectContaining({ id: owner.id, verified: false }),
      { id: student.id, displayName: "Unverified Student", verified: false },
    ]);
  });

  it("lets only the owner remove members and never the owner", async () => {
    const owner = await createAccount("remove-owner");
    const student = await createAccount("remove-student");
    const otherOwner = await createAccount("remove-other-owner");
    const groupId = await createGroupAs(owner.cookie);
    const otherGroupId = await createGroupAs(otherOwner.cookie, "Group B");

    await request(app)
      .post(`/api/v1/groups/${groupId}/members`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ email: student.email })
      .expect(201);

    const crossGroup = await request(app)
      .delete(`/api/v1/groups/${otherGroupId}/members/${student.id}`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie);
    expect(crossGroup.status).toBe(404);

    const ownerRemoval = await request(app)
      .delete(`/api/v1/groups/${groupId}/members/${owner.id}`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie);
    expect(ownerRemoval.status).toBe(409);

    const removal = await request(app)
      .delete(`/api/v1/groups/${groupId}/members/${student.id}`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie);
    expect(removal.status).toBe(200);
    expect(removal.body.data).toEqual({ removed: true });

    const membership = await prisma.groupMember.findUnique({
      where: { groupId_userId: { groupId, userId: student.id } },
    });
    expect(membership).toBeNull();
  });
});

async function createProblem(name: string): Promise<string> {
  const contestId = 100000 + Math.floor(Math.random() * 800000);
  const problem = await prisma.problem.create({
    data: {
      cfContestId: contestId,
      cfIndex: "A",
      name,
      rating: 1200,
      tags: ["graphs"],
      url: `https://codeforces.com/problemset/problem/${contestId}/A`,
    },
  });
  createdProblemIds.push(problem.id);
  return problem.id;
}

async function addSubmission(
  userId: string,
  problemId: string,
  verdict: string,
  submittedAt: Date,
): Promise<void> {
  submissionCounter += 1;
  await prisma.submission.create({
    data: {
      userId,
      problemId,
      cfSubmissionId: submissionCounter,
      verdict,
      language: "GNU C++20",
      submittedAt,
    },
  });
}

describe("coaching plan routes", () => {
  it("requires a session on plan routes", async () => {
    const planId = randomUUID();
    const responses = await Promise.all([
      request(app)
        .post(`/api/v1/plans/${planId}/tasks`)
        .set(mutationHeaders())
        .send({ problemIds: [randomUUID()], assignedToUserId: null }),
      request(app).get(`/api/v1/plans/${planId}/progress`),
    ]);

    for (const response of responses) {
      expect(response.status).toBe(401);
    }
  });

  it("restricts plan creation and progress to the group owner", async () => {
    const owner = await createAccount("plan-owner");
    const student = await createAccount("plan-student");
    const outsider = await createAccount("plan-outsider");
    const groupId = await createGroupAs(owner.cookie);

    await request(app)
      .post(`/api/v1/groups/${groupId}/members`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ email: student.email })
      .expect(201);

    const studentCreate = await request(app)
      .post(`/api/v1/groups/${groupId}/plans`)
      .set(mutationHeaders())
      .set("Cookie", student.cookie)
      .send({ title: "Student plan" });
    expect(studentCreate.status).toBe(403);

    const outsiderCreate = await request(app)
      .post(`/api/v1/groups/${groupId}/plans`)
      .set(mutationHeaders())
      .set("Cookie", outsider.cookie)
      .send({ title: "Outsider plan" });
    expect(outsiderCreate.status).toBe(404);

    const create = await request(app)
      .post(`/api/v1/groups/${groupId}/plans`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ title: "  Week 1  ", deadline: "2027-01-10T18:00:00.000Z" });
    expect(create.status).toBe(201);
    expect(create.body.data).toMatchObject({
      groupId,
      title: "Week 1",
      deadline: "2027-01-10T18:00:00.000Z",
      taskCount: 0,
    });
    const planId = create.body.data.id as string;

    const studentList = await request(app)
      .get(`/api/v1/groups/${groupId}/plans`)
      .set("Cookie", student.cookie);
    expect(studentList.status).toBe(200);
    expect(studentList.body.data).toHaveLength(1);

    const outsiderList = await request(app)
      .get(`/api/v1/groups/${groupId}/plans`)
      .set("Cookie", outsider.cookie);
    expect(outsiderList.status).toBe(404);

    const studentProgress = await request(app)
      .get(`/api/v1/plans/${planId}/progress`)
      .set("Cookie", student.cookie);
    expect(studentProgress.status).toBe(403);

    const outsiderProgress = await request(app)
      .get(`/api/v1/plans/${planId}/progress`)
      .set("Cookie", outsider.cookie);
    expect(outsiderProgress.status).toBe(404);
  });

  it("assigns tasks only to existing problems and student members", async () => {
    const owner = await createAccount("task-owner");
    const student = await createAccount("task-student");
    const outsider = await createAccount("task-outsider");
    const groupId = await createGroupAs(owner.cookie);

    await request(app)
      .post(`/api/v1/groups/${groupId}/members`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ email: student.email })
      .expect(201);

    const plan = await request(app)
      .post(`/api/v1/groups/${groupId}/plans`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ title: "Tasks plan" });
    const planId = plan.body.data.id as string;
    const problemId = await createProblem("Assignable Problem");

    async function assign(body: Record<string, unknown>) {
      return request(app)
        .post(`/api/v1/plans/${planId}/tasks`)
        .set(mutationHeaders())
        .set("Cookie", owner.cookie)
        .send(body);
    }

    expect((await assign({ problemIds: [problemId], assignedToUserId: owner.id })).status).toBe(400);
    expect((await assign({ problemIds: [problemId], assignedToUserId: outsider.id })).status).toBe(
      400,
    );
    expect(
      (await assign({ problemIds: [randomUUID()], assignedToUserId: null })).status,
    ).toBe(400);
    expect(
      (await assign({ problemIds: [problemId, problemId], assignedToUserId: null })).status,
    ).toBe(400);
    expect(
      (
        await assign({
          problemIds: [problemId],
          assignedToUserId: null,
          planId: randomUUID(),
        })
      ).status,
    ).toBe(400);

    const groupTask = await assign({ problemIds: [problemId], assignedToUserId: null });
    expect(groupTask.status).toBe(201);
    expect(groupTask.body.data[0]).toMatchObject({
      planId,
      problemId,
      assignedToUserId: null,
    });

    const individualTask = await assign({
      problemIds: [problemId],
      assignedToUserId: student.id,
    });
    expect(individualTask.status).toBe(201);
    expect(individualTask.body.data[0].assignedToUserId).toBe(student.id);
  });

  it("computes task status, group progress, and plan status from submissions", async () => {
    const owner = await createAccount("progress-owner");
    const firstStudent = await createAccount("progress-first");
    const secondStudent = await createAccount("progress-second");
    const groupId = await createGroupAs(owner.cookie);

    for (const student of [firstStudent, secondStudent]) {
      await request(app)
        .post(`/api/v1/groups/${groupId}/members`)
        .set(mutationHeaders())
        .set("Cookie", owner.cookie)
        .send({ email: student.email })
        .expect(201);
    }

    const plan = await request(app)
      .post(`/api/v1/groups/${groupId}/plans`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ title: "Progress plan" });
    const planId = plan.body.data.id as string;

    const groupProblemId = await createProblem("Group Problem");
    const individualProblemId = await createProblem("Individual Problem");

    const groupTask = await request(app)
      .post(`/api/v1/plans/${planId}/tasks`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ problemIds: [groupProblemId], assignedToUserId: null });
    const groupTaskId = groupTask.body.data[0].id as string;

    const individualTask = await request(app)
      .post(`/api/v1/plans/${planId}/tasks`)
      .set(mutationHeaders())
      .set("Cookie", owner.cookie)
      .send({ problemIds: [individualProblemId], assignedToUserId: firstStudent.id });
    const individualTaskId = individualTask.body.data[0].id as string;

    // An AC submitted before the task existed does not count.
    await addSubmission(
      firstStudent.id,
      groupProblemId,
      "OK",
      new Date(Date.now() - 60_000),
    );
    await addSubmission(
      secondStudent.id,
      groupProblemId,
      "OK",
      new Date(Date.now() + 60_000),
    );

    async function progress() {
      const response = await request(app)
        .get(`/api/v1/plans/${planId}/progress`)
        .set("Cookie", owner.cookie);
      expect(response.status).toBe(200);
      return response.body.data as {
        planStatus: string;
        groupProgress: number | null;
        tasks: { taskId: string; students: { userId: string; status: string }[] }[];
      };
    }

    let result = await progress();
    expect(result.groupProgress).toBe(0.5);
    expect(result.planStatus).toBe("PENDING");
    const groupRow = result.tasks.find((task) => task.taskId === groupTaskId);
    expect(groupRow?.students).toEqual([
      { userId: firstStudent.id, status: "PENDING" },
      { userId: secondStudent.id, status: "SOLVED" },
    ]);
    const individualRow = result.tasks.find((task) => task.taskId === individualTaskId);
    expect(individualRow?.students).toEqual([
      { userId: firstStudent.id, status: "PENDING" },
    ]);

    await addSubmission(
      firstStudent.id,
      groupProblemId,
      "OK",
      new Date(Date.now() + 60_000),
    );
    result = await progress();
    expect(result.groupProgress).toBe(1);

    await prisma.trainingPlan.update({
      where: { id: planId },
      data: { deadline: new Date(Date.now() - 60_000) },
    });
    result = await progress();
    expect(result.planStatus).toBe("OVERDUE");

    await addSubmission(
      firstStudent.id,
      individualProblemId,
      "OK",
      new Date(Date.now() + 60_000),
    );
    result = await progress();
    expect(result.planStatus).toBe("COMPLETED");
  });
});
