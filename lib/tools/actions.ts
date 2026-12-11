import { randomUUID } from "node:crypto";
import { z } from "zod";
import { readDb, writeDb } from "@/lib/db/store";
import { defineTool } from "./define";
import { getStudentAndSubjects, DateString } from "./shared";

const CardRequest = z.discriminatedUnion("type", [
  z.object({ type: z.literal("SCHEDULE_REVISION"), subject: z.string().min(1), title: z.string().min(1), dueDate: DateString, tasks: z.array(z.object({ title: z.string().trim().min(1), dueDate: DateString })).min(1).max(7).optional() }),
  z.object({ type: z.literal("OPEN_PLUTO_NOTE"), artifactId: z.string().min(1) }),
  z.object({ type: z.literal("OPEN_KABIR_PACK"), artifactId: z.string().min(1) }),
  z.object({ type: z.literal("START_QUIZ"), subject: z.string().min(1), module: z.string().min(1) }),
  z.object({ type: z.literal("ASK_UZI_RULE"), topic: z.string().min(1) }),
]);
export const ActionCardSchema = z.object({ id: z.string(), type: z.enum(["SCHEDULE_REVISION", "OPEN_PLUTO_NOTE", "OPEN_KABIR_PACK", "START_QUIZ", "ASK_UZI_RULE"]), label: z.string(), payload: z.record(z.string(), z.unknown()) });
export type ActionCard = z.infer<typeof ActionCardSchema>;
const ActionInput = z.discriminatedUnion("type", [
  z.object({ type: z.literal("RECOMMEND_CARD"), card: CardRequest }),
  z.object({ type: z.literal("ADD_PLAN_TASKS"), subject: z.string().trim().min(1), tasks: z.array(z.object({ title: z.string().trim().min(1), dueDate: DateString })).min(1) }),
]);
const Output = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("CARD"), card: ActionCardSchema }),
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
export const mutateStudyPlanOrRecommendAction = defineTool({
  name: "mutate_study_plan_or_recommend_action", description: "Add study plan tasks or return up to three grounded action cards per answer. For a recovery or planning recommendation, include a SCHEDULE_REVISION card with tasks based on the student's weak modules and exam date. Use matching saved Pluto artifact IDs exactly as returned by get_agent_artifacts.", inputSchema: z.object({ studentId: z.string().trim().min(1), action: ActionInput }), outputSchema: Output,
  async execute({ studentId, action }) {
    const { db, subjects } = await getStudentAndSubjects(studentId, action.type === "ADD_PLAN_TASKS" ? action.subject : action.type === "RECOMMEND_CARD" && (action.card.type === "SCHEDULE_REVISION" || action.card.type === "START_QUIZ") ? action.card.subject : undefined);
    if (action.type === "RECOMMEND_CARD") {
      const card = action.card;
      if (card.type === "SCHEDULE_REVISION" && card.tasks) {
        const subject = subjects[0];
        const scoreRows = db.scoreRecords.filter((row) => row.studentId === studentId && row.subject === subject.name);
        const weakModules = [...new Set(scoreRows.map((row) => row.module))].filter((module) => {
          const scores = scoreRows.filter((row) => row.module === module).map((row) => row.scorePct);
          return scores.reduce((sum, score) => sum + score, 0) / scores.length < 60;
        });
        if (weakModules.length === 0 || card.tasks.some((task) => !weakModules.some((module) => task.title.includes(module)))) {
          throw new Error("Schedule revision tasks must reference the student's weak modules.");
        }
        if (card.tasks.some((task) => new Date(task.dueDate).getTime() > new Date(subject.examDate).getTime())) {
          throw new Error("Schedule revision task dates must be on or before the subject exam date.");
        }
      }
      if (card.type === "OPEN_PLUTO_NOTE" || card.type === "OPEN_KABIR_PACK") {
        const artifact = db.artifacts.find((item) => item.id === card.artifactId && item.studentId === studentId && (card.type === "OPEN_PLUTO_NOTE" ? item.agent === "PLUTO" && item.type === "NOTE" : item.agent === "KABIR" && ["QBANK", "PYQ_PACK", "VIVA_IMP", "FORMULA_LIST"].includes(item.type)));
        if (!artifact) throw new Error(`No matching saved artifact found for ${card.type}.`);
      }
      const result: ActionCard = { id: randomUUID(), type: card.type, label: cardLabel(card), payload: card };
      return { kind: "CARD" as const, card: result };
    }
    const subjectName = subjects[0].name;
    const newTasks = action.tasks.map((task) => ({ id: randomUUID(), studentId, subject: subjectName, title: task.title, dueDate: task.dueDate, status: "TODO" as const, source: "BHAI" as const }));
    for (const task of newTasks) {
      const duplicate = db.planTasks.some((existing) => existing.studentId === studentId && existing.subject === subjectName && existing.title === task.title && existing.dueDate === task.dueDate);
      if (duplicate) throw new Error(`Duplicate plan task: "${task.title}" for ${subjectName} at ${task.dueDate}.`);
    }
    db.planTasks.push(...newTasks);
    await writeDb(db);
    return { kind: "TASKS_ADDED" as const, tasks: newTasks };
  },
});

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
