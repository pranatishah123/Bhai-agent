import { seed } from "@/data/seed";
import { writeDb } from "@/lib/db/store";

export async function POST(): Promise<Response> {
  await writeDb(seed);
  return Response.json({ ok: true, students: seed.students });
}
