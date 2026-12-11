import { readDb } from "@/lib/db/store";

export async function GET(): Promise<Response> {
  const db = await readDb();
  const students = db.students.map(({ id, name, semester, university, subjects }) => ({ id, name, semester, university, subjects }));
  return Response.json({ students });
}
