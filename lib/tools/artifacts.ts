import { z } from "zod";
import { defineTool } from "./define";
import { getStudentAndSubjects, StudentSubjectInput } from "./shared";

const Output = z.object({ studentId: z.string(), subjects: z.array(z.object({ subject: z.string(), artifacts: z.array(z.object({ id: z.string(), agent: z.enum(["PLUTO", "KABIR", "LILIC"]), type: z.enum(["NOTE", "QBANK", "PYQ_PACK", "VIVA_IMP", "FORMULA_LIST", "DOUBT"]), title: z.string(), createdAt: z.iso.datetime(), summary: z.string() })) })) });
export const getAgentArtifacts = defineTool({
  name: "get_agent_artifacts", description: "Find existing Pluto notes, Kabir packs, and Lilic doubts for a student.", inputSchema: StudentSubjectInput, outputSchema: Output,
  async execute({ studentId, subject }) {
    const { db, subjects } = await getStudentAndSubjects(studentId, subject);
    return { studentId, subjects: subjects.map(({ name }) => ({ subject: name, artifacts: db.artifacts.filter((row) => row.studentId === studentId && row.subject === name).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(({ id, agent, type, title, createdAt, summary }) => ({ id, agent, type, title, createdAt, summary })) })) };
  },
});
