import { randomUUID } from "node:crypto";
import { z } from "zod";
import { readDb, writeDb } from "@/lib/db/store";
import { defineTool } from "./define";
import { getStudentAndSubjects, DateString } from "./shared";

const CardRequest = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SCHEDULE_REVISION").describe("Create a schedule revision button."), subject: z.string().min(1).describe("Exact subject name from tool results."), title: z.string().min(1).describe("Short card title."), dueDate: DateString.describe("ISO date-time on or before the exam."), tasks: z.array(z.object({ title: z.string().trim().min(1).describe("Task based on a weak module or incomplete material."), dueDate: DateString.describe("ISO date-time on or before the exam.") }).strict()).min(1).max(7).optional().describe("Optional, 1 to 7 schedule tasks.") }).strict(),
  z.object({ type: z.literal("OPEN_PLUTO_NOTE").describe("Open a saved Pluto note."), artifactId: z.string().min(1).describe("Exact Pluto note ID from get_agent_artifacts.") }).strict(),
  z.object({ type: z.literal("OPEN_KABIR_PACK").describe("Open a saved Kabir pack."), artifactId: z.string().min(1).describe("Exact Kabir artifact ID from get_agent_artifacts.") }).strict(),
  z.object({ type: z.literal("START_QUIZ").describe("Start a quiz on a returned weak module."), subject: z.string().min(1).describe("Exact subject name from tool results."), module: z.string().min(1).describe("Exact module name from get_weak_topics.") }).strict(),
  z.object({ type: z.literal("ASK_UZI_RULE").describe("Open a university rule question."), topic: z.string().min(1).describe("Topic for Uzi.") }).strict(),
]);
export const ActionCardSchema = z.object({ id: z.string(), type: z.enum(["SCHEDULE_REVISION", "OPEN_PLUTO_NOTE", "OPEN_KABIR_PACK", "START_QUIZ", "ASK_UZI_RULE"]), label: z.string(), payload: z.record(z.string(), z.unknown()) });
export type ActionCard = z.infer<typeof ActionCardSchema>;
const StudentId = z.string().trim().min(1).describe("Known student ID, such as rohan or ananya.");
const ActionInput = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("RECOMMEND_CARDS").describe("Return up to three grounded cards without changing the plan."),
    studentId: StudentId,
    scheduleSubject: z.string().trim().min(1).optional().describe("Exact subject for a schedule card."),
    scheduleTitle: z.string().trim().min(1).optional().describe("Required with scheduleSubject and scheduleDueDate."),
    scheduleDueDate: DateString.optional().describe("Required with scheduleSubject and scheduleTitle; ISO date-time on or before the exam."),
    scheduleTasksJson: z.string().optional().describe("Optional JSON array string of 1 to 7 {title,dueDate} tasks, based on returned weak modules or incomplete material."),
    plutoArtifactId: z.string().trim().min(1).optional().describe("Exact Pluto note artifactId from get_agent_artifacts."),
    kabirArtifactId: z.string().trim().min(1).optional().describe("Exact Kabir pack artifactId from get_agent_artifacts."),
    quizSubject: z.string().trim().min(1).optional().describe("Exact subject for a quiz card."),
    quizModule: z.string().trim().min(1).optional().describe("Required with quizSubject; exact module from get_weak_topics."),
    uziTopic: z.string().trim().min(1).optional().describe("Topic for an Uzi rule card."),
  }).strict(),
  z.object({ operation: z.literal("ADD_PLAN_TASKS").describe("Persist tasks only when the student explicitly asked to save a plan."), studentId: StudentId, subject: z.string().trim().min(1).describe("Exact subject name."), tasksJson: z.string().min(2).describe("JSON array string of {title,dueDate} tasks.") }).strict(),
]);
const Output = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("CARD"), card: ActionCardSchema }),
  z.object({ kind: z.literal("CARDS"), cards: z.array(ActionCardSchema).min(1).max(3) }),
  z.object({ kind: z.literal("TASKS_ADDED"), tasks: z.array(z.object({ id: z.string(), studentId: z.string(), subject: z.string(), title: z.string(), dueDate: DateString, status: z.literal("TODO"), source: z.literal("BHAI") })) }),
]);

function cardLabel(request: z.infer<typeof CardRequest>): string {
  switch (request.type) {
    case "SCHEDULE_REVISION": return `Schedule: ${request.title}`;
    case "OPEN_PLUTO_NOTE": return "Open Pluto note";
    case "OPEN_KABIR_PACK": return "Open Kabir pack";
    case "START_QUIZ": return `Start ${request.module} quiz`;
    case "ASK_UZI_RULE": return `Ask Uzi: ${request.topic}`;
  }
}
function parseCardRequest(value: unknown, field: string): z.infer<typeof CardRequest> {
  const parsed = CardRequest.safeParse(value);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => {
      const path = issue.path.map(String).join(".");
      return `${field}${path ? `.${path}` : ""}: ${issue.message}`;
    });
    throw new Error(`Invalid ${field}: ${details.join("; ")}`);
  }
  return parsed.data;
}
function parseTaskJson(rawTasks: string, field: string, maxItems?: number): Array<{ title: string; dueDate: string }> {
  let value: unknown;
  try {
    value = JSON.parse(rawTasks) as unknown;
  } catch {
    throw new Error(`${field} must be a JSON array of task objects.`);
  }
  const taskSchema = z.array(z.object({ title: z.string().trim().min(1), dueDate: DateString }).strict()).min(1);
  const parsed = taskSchema.safeParse(value);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${field}${issue.path.length ? `.${issue.path.map(String).join(".")}` : ""}: ${issue.message}`);
    throw new Error(details.join("; "));
  }
  if (maxItems !== undefined && parsed.data.length > maxItems) {
    throw new Error(`${field} must contain no more than ${maxItems} tasks.`);
  }
  return parsed.data;
}
export const mutateStudyPlanOrRecommendAction = defineTool({
  name: "mutate_study_plan_or_recommend_action", description: "Return up to three grounded cards using flat fields, or save tasks when explicitly requested. Example: {\"operation\":\"RECOMMEND_CARDS\",\"studentId\":\"rohan\",\"scheduleSubject\":\"Operating Systems\",\"scheduleTitle\":\"Revise Deadlocks\",\"scheduleDueDate\":\"2026-12-15T12:30:00.000Z\",\"quizSubject\":\"Operating Systems\",\"quizModule\":\"Deadlocks\"}. For schedule tasks, use scheduleTasksJson as a JSON array string. Use exact subjects, modules, and artifact IDs from tool results.", inputSchema: ActionInput, outputSchema: Output,
  async execute(input) {
    if (input.operation === "RECOMMEND_CARDS") {
      const { db, subjects } = await getStudentAndSubjects(input.studentId);
      const requests: z.infer<typeof CardRequest>[] = [];
      const hasScheduleFields = input.scheduleSubject !== undefined || input.scheduleTitle !== undefined || input.scheduleDueDate !== undefined || input.scheduleTasksJson !== undefined;
      if (hasScheduleFields) {
        const tasks = input.scheduleTasksJson === undefined ? undefined : parseTaskJson(input.scheduleTasksJson, "scheduleTasksJson", 7);
        requests.push(parseCardRequest({ type: "SCHEDULE_REVISION", subject: input.scheduleSubject, title: input.scheduleTitle, dueDate: input.scheduleDueDate, ...(tasks === undefined ? {} : { tasks }) }, "schedule"));
      }
      if (input.plutoArtifactId !== undefined) requests.push(parseCardRequest({ type: "OPEN_PLUTO_NOTE", artifactId: input.plutoArtifactId }, "plutoArtifactId"));
      if (input.kabirArtifactId !== undefined) requests.push(parseCardRequest({ type: "OPEN_KABIR_PACK", artifactId: input.kabirArtifactId }, "kabirArtifactId"));
      const hasQuizFields = input.quizSubject !== undefined || input.quizModule !== undefined;
      if (hasQuizFields) requests.push(parseCardRequest({ type: "START_QUIZ", subject: input.quizSubject, module: input.quizModule }, "quiz"));
      if (input.uziTopic !== undefined) requests.push(parseCardRequest({ type: "ASK_UZI_RULE", topic: input.uziTopic }, "uziTopic"));
      if (requests.length === 0) throw new Error("Provide at least one complete card field group.");
      if (requests.length > 3) throw new Error("Provide no more than three cards per turn.");
      const seenTypes = new Set<string>();
      const cards = requests.map((request) => {
        if (seenTypes.has(request.type)) throw new Error("Only one action card of each type is allowed.");
        seenTypes.add(request.type);
        return makeRecommendedCard(input.studentId, db, subjects, request);
      });
      return { kind: "CARDS" as const, cards };
    }
    const { db, subjects } = await getStudentAndSubjects(input.studentId, input.subject);
    const subjectName = subjects[0].name;
    const tasks = parseTaskJson(input.tasksJson, "tasksJson");
    const newTasks = tasks.map((task) => ({ id: randomUUID(), studentId: input.studentId, subject: subjectName, title: task.title, dueDate: task.dueDate, status: "TODO" as const, source: "BHAI" as const }));
    for (const task of newTasks) {
      const duplicate = db.planTasks.some((existing) => existing.studentId === input.studentId && existing.subject === subjectName && existing.title === task.title && existing.dueDate === task.dueDate);
      if (duplicate) throw new Error(`Duplicate plan task: "${task.title}" for ${subjectName} at ${task.dueDate}.`);
    }
    db.planTasks.push(...newTasks);
    await writeDb(db);
    return { kind: "TASKS_ADDED" as const, tasks: newTasks };
  },
});

function makeRecommendedCard(studentId: string, db: Awaited<ReturnType<typeof readDb>>, subjects: Awaited<ReturnType<typeof getStudentAndSubjects>>["subjects"], request: z.infer<typeof CardRequest>): ActionCard {
  if (request.type === "START_QUIZ" && !subjects.some((item) => item.name === request.subject)) {
    throw new Error(`Unknown subject "${request.subject}" for student "${studentId}".`);
  }
  if (request.type === "SCHEDULE_REVISION" && request.tasks) {
    const subject = subjects.find((item) => item.name === request.subject);
    if (!subject) throw new Error(`Unknown subject "${request.subject}" for student "${studentId}".`);
    const scoreRows = db.scoreRecords.filter((row) => row.studentId === studentId && row.subject === subject.name);
    const weakModules = [...new Set(scoreRows.map((row) => row.module))].filter((module) => {
      const scores = scoreRows.filter((row) => row.module === module).map((row) => row.scorePct);
      return scores.reduce((sum, score) => sum + score, 0) / scores.length < 60;
    });
    const incompleteMaterials = db.materialProgress.filter((row) => row.studentId === studentId && row.subject === subject.name && row.completedUnits < row.totalUnits);
    const materialLabels: Record<string, string[]> = { BH_NOTES: ["bh notes"], PYQ: ["pyq", "past paper"], VIVA_IMP: ["viva", "imp"], QBANK: ["qbank"] };
    const hasKnownFocus = (title: string) => weakModules.some((module) => title.includes(module)) || incompleteMaterials.some((row) => materialLabels[row.kind].some((label) => title.toLocaleLowerCase().includes(label)));
    const invalidTask = request.tasks.findIndex((task) => !hasKnownFocus(task.title));
    if (invalidTask >= 0) {
      throw new Error(`scheduleTasksJson.${invalidTask}.title must reference a returned weak module or incomplete material such as BH Notes, PYQs/past paper, or Viva/IMP sets.`);
    }
    if (request.tasks.some((task) => new Date(task.dueDate).getTime() > new Date(subject.examDate).getTime())) {
      throw new Error("Schedule revision task dates must be on or before the subject exam date.");
    }
  }
  if (request.type === "OPEN_PLUTO_NOTE" || request.type === "OPEN_KABIR_PACK") {
    const artifact = db.artifacts.find((item) => item.id === request.artifactId && item.studentId === studentId && (request.type === "OPEN_PLUTO_NOTE" ? item.agent === "PLUTO" && item.type === "NOTE" : item.agent === "KABIR" && ["QBANK", "PYQ_PACK", "VIVA_IMP", "FORMULA_LIST"].includes(item.type)));
    if (!artifact) throw new Error(`No matching saved artifact found for ${request.type}.`);
  }
  return { id: randomUUID(), type: request.type, label: cardLabel(request), payload: request };
}

type ApplyActionResult = { ok: true; data: unknown } | { ok: false; error: string };
const actionCardRuns = new Map<string, Promise<ApplyActionResult>>();

export function applyActionCard(studentId: string, rawCard: unknown): Promise<ApplyActionResult> {
  const parsed = ActionCardSchema.safeParse(rawCard);
  if (!parsed.success) return Promise.resolve({ ok: false, error: "Invalid action card." });
  const runKey = `${studentId}:${parsed.data.id}`;
  const activeRun = actionCardRuns.get(runKey);
  if (activeRun) return activeRun;
  const pending = applyParsedActionCard(studentId, parsed.data);
  actionCardRuns.set(runKey, pending);
  return pending;
}

async function applyParsedActionCard(studentId: string, card: ActionCard): Promise<ApplyActionResult> {
  try {
    if (card.type === "SCHEDULE_REVISION") {
      const payload = z.object({ subject: z.string(), title: z.string(), dueDate: DateString, tasks: z.array(z.object({ title: z.string(), dueDate: DateString })).min(1).max(7).optional() }).parse(card.payload);
      const { db, subjects } = await getStudentAndSubjects(studentId, payload.subject);
      const subjectName = subjects[0].name;
      const items = payload.tasks ?? [{ title: payload.title, dueDate: payload.dueDate }];
      const taskIds = items.map((_, index) => index === 0 ? card.id : `${card.id}:${index}`);
      const existing = db.planTasks.filter((task) => taskIds.includes(task.id));
      if (existing.length === taskIds.length) return { ok: true, data: { kind: "TASKS_ADDED", tasks: existing } };
      const tasks = items.map((item, index) => ({ id: taskIds[index], studentId, subject: subjectName, title: item.title, dueDate: item.dueDate, status: "TODO" as const, source: "BHAI" as const }));
      db.planTasks.push(...tasks.filter((task) => !existing.some((item) => item.id === task.id)));
      await writeDb(db);
      return { ok: true, data: { kind: "TASKS_ADDED", tasks } };
    }
    const { db } = await getStudentAndSubjects(studentId);
    if (card.type === "OPEN_PLUTO_NOTE" || card.type === "OPEN_KABIR_PACK") {
      const payload = z.object({ artifactId: z.string() }).parse(card.payload);
      const artifact = db.artifacts.find((item) => item.id === payload.artifactId && item.studentId === studentId && (card.type === "OPEN_PLUTO_NOTE" ? item.agent === "PLUTO" && item.type === "NOTE" : item.agent === "KABIR"));
      return artifact ? { ok: true, data: artifact } : { ok: false, error: "Saved artifact not found." };
    }
    if (card.type === "START_QUIZ") {
      const payload = z.object({ subject: z.string(), module: z.string() }).parse(card.payload);
      const { subjects } = await getStudentAndSubjects(studentId, payload.subject);
      return { ok: true, data: { subject: subjects[0].name, module: payload.module, action: "START_QUIZ" } };
    }
    const payload = z.object({ topic: z.string() }).parse(card.payload);
    return { ok: true, data: { topic: payload.topic, action: "ASK_UZI_RULE" } };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not apply action card." };
  }
}
