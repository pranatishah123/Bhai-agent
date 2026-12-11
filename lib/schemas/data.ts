import { z } from "zod";

export const StudentSchema = z.object({
  id: z.string(), name: z.string(), semester: z.number().int().positive(),
  university: z.enum(["MU", "GTU"]),
  subjects: z.array(z.object({ name: z.string(), examDate: z.iso.datetime() })),
});
export const MaterialProgressSchema = z.object({
  studentId: z.string(), subject: z.string(), kind: z.enum(["BH_NOTES", "PYQ", "VIVA_IMP", "QBANK"]),
  totalUnits: z.number().nonnegative(), completedUnits: z.number().nonnegative(), unitLabel: z.enum(["pages", "papers", "sets"]),
}).refine((v) => v.completedUnits <= v.totalUnits, "completedUnits cannot exceed totalUnits");
export const ReadingStatsSchema = z.object({ studentId: z.string(), subject: z.string(), hoursRead: z.number().nonnegative(), hoursTarget: z.number().nonnegative(), streakDays: z.number().int().nonnegative() });
export const ScoreRecordSchema = z.object({ studentId: z.string(), subject: z.string(), module: z.string(), type: z.enum(["QUIZ", "LAB"]), scorePct: z.number().min(0).max(100) });
export const ArtifactSchema = z.object({ id: z.string(), studentId: z.string(), subject: z.string(), agent: z.enum(["PLUTO", "KABIR", "LILIC"]), type: z.enum(["NOTE", "QBANK", "PYQ_PACK", "VIVA_IMP", "FORMULA_LIST", "DOUBT"]), title: z.string(), createdAt: z.iso.datetime(), summary: z.string() });
export const PlanTaskSchema = z.object({ id: z.string(), studentId: z.string(), subject: z.string(), title: z.string(), dueDate: z.iso.datetime(), status: z.enum(["TODO", "DONE", "OVERDUE"]), source: z.enum(["SEEDED", "BHAI"]) });
export const UziRuleSchema = z.object({ university: z.enum(["MU", "GTU"]), topic: z.string(), rule: z.string(), verified: z.literal(false), note: z.literal("Simulated sample data") });
export const DbSchema = z.object({ students: z.array(StudentSchema), materialProgress: z.array(MaterialProgressSchema), readingStats: z.array(ReadingStatsSchema), scoreRecords: z.array(ScoreRecordSchema), artifacts: z.array(ArtifactSchema), planTasks: z.array(PlanTaskSchema), uziRules: z.array(UziRuleSchema) });
export type Student = z.infer<typeof StudentSchema>;
export type MaterialProgress = z.infer<typeof MaterialProgressSchema>;
export type ReadingStats = z.infer<typeof ReadingStatsSchema>;
export type ScoreRecord = z.infer<typeof ScoreRecordSchema>;
export type Artifact = z.infer<typeof ArtifactSchema>;
export type PlanTask = z.infer<typeof PlanTaskSchema>;
export type UziRule = z.infer<typeof UziRuleSchema>;
export type Db = z.infer<typeof DbSchema>;
