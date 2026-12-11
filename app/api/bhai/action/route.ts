import { z } from "zod";
import { applyActionCard } from "@/lib/tools/actions";
import { readDb } from "@/lib/db/store";

const RequestSchema = z.object({ studentId: z.string().trim().min(1), card: z.unknown() });
export async function POST(request: Request): Promise<Response> {
  const parsed = RequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request body", issues: parsed.error.issues }, { status: 400 });
  const result = await applyActionCard(parsed.data.studentId, parsed.data.card);
  if (!result.ok) return Response.json({ error: result.error }, { status: 400 });
  const db = await readDb();
  const plan = db.planTasks.filter((task) => task.studentId === parsed.data.studentId);
  return Response.json({ result: result.data, plan });
}
