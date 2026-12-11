import { z } from "zod";
import { defineTool } from "./define";
import { getStudentAndSubjects, StudentSubjectInput } from "./shared";

const Output = z.object({ studentId: z.string(), subjects: z.array(z.object({ subject: z.string(), modules: z.array(z.object({ module: z.string(), quizScores: z.array(z.number()), labScores: z.array(z.number()), averageScorePct: z.number(), weak: z.boolean() })) })) });
export const getWeakTopics = defineTool({
  name: "get_weak_topics", description: "Aggregate quiz and lab scores by subject and module, weakest first.", inputSchema: StudentSubjectInput, outputSchema: Output,
  async execute({ studentId, subject }) {
    const { db, subjects } = await getStudentAndSubjects(studentId, subject);
    const results = subjects.map(({ name }) => {
      const rows = db.scoreRecords.filter((row) => row.studentId === studentId && row.subject === name);
      const modules = [...new Set(rows.map((row) => row.module))].map((module) => {
        const scores = rows.filter((row) => row.module === module);
        const quizScores = scores.filter((row) => row.type === "QUIZ").map((row) => row.scorePct);
        const labScores = scores.filter((row) => row.type === "LAB").map((row) => row.scorePct);
        const all = [...quizScores, ...labScores];
        const averageScorePct = all.reduce((total, score) => total + score, 0) / all.length;
        return { module, quizScores, labScores, averageScorePct, weak: averageScorePct < 60 };
      }).sort((a, b) => a.averageScorePct - b.averageScorePct);
      return { subject: name, modules };
    });
    return { studentId, subjects: results };
  },
});
