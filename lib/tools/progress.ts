import { z } from "zod";
import { defineTool } from "./define";
import { getStudentAndSubjects, StudentSubjectInput } from "./shared";

const Output = z.object({ studentId: z.string(), subjects: z.array(z.object({ subject: z.string(), materials: z.array(z.object({ kind: z.enum(["BH_NOTES", "PYQ", "VIVA_IMP", "QBANK"]), percentCompleted: z.number(), remainingUnits: z.number(), unitLabel: z.enum(["pages", "papers", "sets"]) })), reading: z.object({ hoursRead: z.number(), hoursTarget: z.number(), streakDays: z.number() }).nullable() })) });
export const getStudentProgress = defineTool({
  name: "get_student_progress", description: "Read per-subject material completion, remaining units, reading hours, and streak.", inputSchema: StudentSubjectInput, outputSchema: Output,
  async execute({ studentId, subject }) {
    const { db, subjects } = await getStudentAndSubjects(studentId, subject);
    return { studentId, subjects: subjects.map(({ name }) => ({ subject: name, materials: db.materialProgress.filter((row) => row.studentId === studentId && row.subject === name).map((row) => ({ kind: row.kind, percentCompleted: row.totalUnits === 0 ? 100 : Math.round(row.completedUnits / row.totalUnits * 100), remainingUnits: row.totalUnits - row.completedUnits, unitLabel: row.unitLabel })), reading: db.readingStats.find((row) => row.studentId === studentId && row.subject === name) ?? null })) };
  },
});
