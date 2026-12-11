import { z } from "zod";
import { tools } from "@/lib/tools";

const StudentId = z.string().trim().min(1);
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const params = await context.params;
  const parsedId = StudentId.safeParse(params.id);
  if (!parsedId.success) return Response.json({ error: "Invalid student ID." }, { status: 400 });
  const studentId = parsedId.data;
  const [progress, weakTopics, artifacts, plan] = await Promise.all([
    tools.get_student_progress.run({ studentId }),
    tools.get_weak_topics.run({ studentId }),
    tools.get_agent_artifacts.run({ studentId }),
    tools.get_study_plan.run({ studentId, range: "week" }),
  ]);
  const failed = [progress, weakTopics, artifacts, plan].find((result) => !result.ok);
  if (failed && !failed.ok) return Response.json({ error: failed.error.message }, { status: 404 });
  if (!progress.ok || !weakTopics.ok || !artifacts.ok || !plan.ok) return Response.json({ error: "Could not build student snapshot." }, { status: 500 });
  return Response.json({ studentId, progress: progress.data, weakTopics: weakTopics.data, artifacts: artifacts.data, plan: plan.data });
}
