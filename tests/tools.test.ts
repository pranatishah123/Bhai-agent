import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readDb, writeDb } from "@/lib/db/store";
import { tools } from "@/lib/tools";
import { applyActionCard } from "@/lib/tools/actions";
import type { Db } from "@/lib/schemas/data";

let originalDb: Db;
beforeAll(async () => { originalDb = await readDb(); });
afterAll(async () => { await writeDb(originalDb); });

describe("five data tools", () => {
  it("get_student_progress accepts valid input and rejects invalid input", async () => {
    expect((await tools.get_student_progress.run({ studentId: "rohan", subject: "Operating Systems" })).ok).toBe(true);
    expect((await tools.get_student_progress.run({ studentId: "", subject: "Operating Systems" })).ok).toBe(false);
  });

  it("get_weak_topics accepts valid input and rejects invalid input", async () => {
    expect((await tools.get_weak_topics.run({ studentId: "rohan", subject: "Operating Systems" })).ok).toBe(true);
    expect((await tools.get_weak_topics.run({ studentId: "", subject: "Operating Systems" })).ok).toBe(false);
  });

  it("get_agent_artifacts accepts valid input and rejects invalid input", async () => {
    expect((await tools.get_agent_artifacts.run({ studentId: "rohan", subject: "Operating Systems" })).ok).toBe(true);
    expect((await tools.get_agent_artifacts.run({ studentId: "", subject: "Operating Systems" })).ok).toBe(false);
  });

  it("get_study_plan accepts valid input and rejects invalid input", async () => {
    expect((await tools.get_study_plan.run({ studentId: "rohan", range: "3days" })).ok).toBe(true);
    expect((await tools.get_study_plan.run({ studentId: "rohan", range: "month" })).ok).toBe(false);
  });

  it("mutate_study_plan_or_recommend_action accepts valid input and rejects invalid input", async () => {
    expect((await tools.mutate_study_plan_or_recommend_action.run({ studentId: "rohan", action: { type: "RECOMMEND_CARD", card: { type: "START_QUIZ", subject: "Operating Systems", module: "Deadlocks" } } })).ok).toBe(true);
    expect((await tools.mutate_study_plan_or_recommend_action.run({ studentId: "rohan", action: { type: "NOT_AN_ACTION" } })).ok).toBe(false);
  });

  it("applies the same schedule card twice without adding a duplicate task", async () => {
    const card = {
      id: "vitest-idempotent-schedule-card",
      type: "SCHEDULE_REVISION" as const,
      label: "Schedule test revision",
      payload: { type: "SCHEDULE_REVISION", subject: "Operating Systems", title: "Vitest idempotency check", dueDate: new Date(Date.now() + 86_400_000).toISOString() },
    };
    const [first, second] = await Promise.all([applyActionCard("rohan", card), applyActionCard("rohan", card)]);
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    const db = await readDb();
    expect(db.planTasks.filter((task) => task.id === card.id)).toHaveLength(1);
  });
});
