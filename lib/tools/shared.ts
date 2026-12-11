import { z } from "zod";
import { readDb } from "@/lib/db/store";

export const StudentSubjectInput = z.object({ studentId: z.string().trim().min(1), subject: z.string().trim().min(1).optional() });
export async function getStudentAndSubjects(studentId: string, subject?: string) {
  const db = await readDb();
  const student = db.students.find((item) => item.id === studentId);
  if (!student) throw new Error(`Unknown studentId "${studentId}".`);
  const subjects = subject ? student.subjects.filter((item) => {
    const name = item.name.toLocaleLowerCase();
    const query = subject.toLocaleLowerCase();
    const initials = item.name.split(/\s+/).map((part) => part[0]).join("").toLocaleLowerCase();
    return name === query || initials === query;
  }) : student.subjects;
  if (subject && subjects.length === 0) throw new Error(`Unknown subject "${subject}" for student "${studentId}".`);
  return { db, student, subjects };
}
export const DateString = z.iso.datetime();
