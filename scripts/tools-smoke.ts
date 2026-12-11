import { tools } from "../lib/tools";
import { readDb, writeDb } from "../lib/db/store";
import { seed } from "../data/seed";

function summarize(value: unknown): string {
  if (typeof value !== "object" || value === null) return String(value);
  if ("subjects" in value && Array.isArray(value.subjects)) return `${value.subjects.length} subject(s)`;
  if ("kind" in value && value.kind === "CARD") return "action card recommended";
  if ("kind" in value && value.kind === "TASKS_ADDED" && "tasks" in value && Array.isArray(value.tasks)) return `${value.tasks.length} task(s) added`;
  return "completed";
}

async function main(): Promise<void> {
  try {
    const calls = [
      [tools.get_student_progress, { studentId: "rohan", subject: "Operating Systems" }],
      [tools.get_weak_topics, { studentId: "rohan", subject: "Operating Systems" }],
      [tools.get_agent_artifacts, { studentId: "rohan", subject: "Operating Systems" }],
      [tools.get_study_plan, { studentId: "rohan", range: "3days" }],
      [tools.mutate_study_plan_or_recommend_action, { studentId: "rohan", action: { type: "RECOMMEND_CARD", card: { type: "START_QUIZ", subject: "Operating Systems", module: "Deadlocks" } } }],
    ] as const;
    for (const [tool, input] of calls) {
      const result = await tool.run(input);
      const duration = result.meta?.latencyMs?.toFixed(2) ?? "n/a";
      console.log(`${tool.name} | ${duration} ms | ${result.ok ? summarize(result.data) : result.error.message}`);
      if (!result.ok) throw new Error(`${tool.name} failed: ${result.error.message}`);
    }
    const db = await readDb();
    const notes = db.materialProgress.find((row) => row.studentId === "rohan" && row.subject === "Operating Systems" && row.kind === "BH_NOTES");
    const pyqs = db.materialProgress.find((row) => row.studentId === "rohan" && row.subject === "Operating Systems" && row.kind === "PYQ");
    if (!notes || !pyqs) throw new Error("Expected BH_NOTES and PYQ material records.");
    const notesPct = Math.round(notes.completedUnits / notes.totalUnits * 100);
    console.log(`BH_NOTES: ${notesPct}% complete, ${notes.totalUnits - notes.completedUnits} pages remaining`);
    console.log(`PYQs completed/total: ${pyqs.completedUnits}/${pyqs.totalUnits}`);

    const weakTopics = await tools.get_weak_topics.run({ studentId: "rohan", subject: "Operating Systems" });
    if (!weakTopics.ok) throw new Error(`get_weak_topics failed: ${weakTopics.error.message}`);
    for (const topic of ["Deadlocks", "Memory Management"]) {
      const score = weakTopics.data.subjects.flatMap((item) => item.modules).find((item) => item.module === topic);
      if (!score) throw new Error(`${topic} score missing from weak topics.`);
      console.log(`${topic} score: ${score.averageScorePct}%`);
    }
    const badStudent = await tools.get_student_progress.run({ studentId: "missing-student", subject: "Operating Systems" });
    console.log(`bad student | ${badStudent.ok ? "unexpected success" : badStudent.error.message}`);
    if (badStudent.ok) throw new Error("Unknown student input was not rejected.");
    const invalidInput = await tools.get_study_plan.run({ studentId: "rohan", range: "month" });
    console.log(`invalid input | ${invalidInput.ok ? "unexpected success" : invalidInput.error.message}`);
    if (invalidInput.ok) throw new Error("Invalid tool input was not rejected.");
  } finally {
    await writeDb(seed);
  }
}

void main();
