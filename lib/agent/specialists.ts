import { generateText, tool } from "ai";
import { z } from "zod";
import { readDb } from "@/lib/db/store";
import { defineTool } from "@/lib/tools/define";
import { getStudentAndSubjects } from "@/lib/tools/shared";
import { withFallback } from "./fallback";

const OutputBase = { delegated: z.literal(true) };
const UziOutput = z.object({ specialist: z.literal("UZI"), delegated: OutputBase.delegated, verified: z.literal(false), note: z.literal("Simulated sample data"), rules: z.array(z.object({ topic: z.string(), rule: z.string() })), message: z.string() });
export const askUzi = defineTool({
  name: "ask_uzi", description: "Look up only simulated, unverified university rule samples matching a student's question.", inputSchema: z.object({ studentId: z.string().min(1), question: z.string().min(1) }), outputSchema: UziOutput,
  async execute({ studentId, question }) {
    const { db, student } = await getStudentAndSubjects(studentId);
    const words = question.toLocaleLowerCase().match(/[a-z0-9]+/g) ?? [];
    const rules = db.uziRules.filter((entry) => entry.university === student.university && words.some((word) => word.length > 2 && entry.topic.toLocaleLowerCase().split(/\s+/).some((topicWord) => topicWord.startsWith(word) || word.startsWith(topicWord)))).map(({ topic, rule }) => ({ topic, rule }));
    return { specialist: "UZI" as const, delegated: true as const, verified: false as const, note: "Simulated sample data" as const, rules, message: rules.length ? "These are simulated sample entries only; consult the university for verified rules." : "No matching simulated rule samples were found." };
  },
});

const KabirOutput = z.object({ specialist: z.literal("KABIR"), delegated: z.literal(true), subject: z.string(), topic: z.string(), existingPacks: z.array(z.object({ id: z.string(), title: z.string(), createdAt: z.string(), summary: z.string() })), notYetCovered: z.string(), newQuestions: z.array(z.string()) });
export const askKabir = defineTool({
  name: "ask_kabir", description: "Review existing Kabir packs and generate a short practice set for uncovered aspects of a topic.", inputSchema: z.object({ studentId: z.string().min(1), subject: z.string().min(1), topic: z.string().min(1) }), outputSchema: KabirOutput,
  async execute({ studentId, subject, topic }) {
    const { db, subjects } = await getStudentAndSubjects(studentId, subject);
    const subjectName = subjects[0].name;
    const existingPacks = db.artifacts.filter((item) => item.studentId === studentId && item.subject === subjectName && item.agent === "KABIR" && ["QBANK", "PYQ_PACK", "VIVA_IMP", "FORMULA_LIST"].includes(item.type) && `${item.title} ${item.summary}`.toLocaleLowerCase().includes(topic.toLocaleLowerCase())).map(({ id, title, createdAt, summary }) => ({ id, title, createdAt, summary }));
    const existingText = existingPacks.length ? existingPacks.map((item) => `${item.title}: ${item.summary}`).join("\n") : "No matching Kabir pack is saved.";
    const uncovered = existingPacks.length ? `Create new questions that do not repeat the existing pack coverage described here: ${existingText}` : `No matching saved pack was found; create a short introductory practice set for ${topic}.`;
    const { result } = await withFallback((model, signal) => generateText({ model, system: "You are Kabir, a careful practice-question specialist. Return only valid JSON with keys notYetCovered (string) and newQuestions (array of 3 to 5 concise questions). Do not claim a question is from an exam paper. Use the saved pack descriptions only to avoid repeating their stated coverage.", prompt: `Subject: ${subjectName}\nTopic: ${topic}\nExisting packs: ${existingText}\nTask: ${uncovered}`, abortSignal: signal, maxRetries: 0, temperature: 0.2 }));
    const generated = z.object({ notYetCovered: z.string(), newQuestions: z.array(z.string()).min(1) }).parse(JSON.parse(result.text));
    return { specialist: "KABIR" as const, delegated: true as const, subject: subjectName, topic, existingPacks, ...generated };
  },
});

const LilicOutput = z.object({ specialist: z.literal("LILIC"), delegated: z.literal(true), subject: z.string(), concept: z.string(), references: z.array(z.object({ agent: z.enum(["PLUTO", "LILIC"]), title: z.string(), summary: z.string() })), explanation: z.string(), steps: z.array(z.string()), example: z.string() });
export const askLilic = defineTool({
  name: "ask_lilic", description: "Ground a concept explanation in the student's matching Pluto notes and Lilic doubts.", inputSchema: z.object({ studentId: z.string().min(1), subject: z.string().min(1), concept: z.string().min(1) }), outputSchema: LilicOutput,
  async execute({ studentId, subject, concept }) {
    const { db, subjects } = await getStudentAndSubjects(studentId, subject);
    const subjectName = subjects[0].name;
    const references = db.artifacts.filter((item) => item.studentId === studentId && item.subject === subjectName && (item.agent === "PLUTO" || item.agent === "LILIC") && `${item.title} ${item.summary}`.toLocaleLowerCase().includes(concept.toLocaleLowerCase())).map(({ agent, title, summary }) => ({ agent: agent as "PLUTO" | "LILIC", title, summary }));
    const { result } = await withFallback((model, signal) => generateText({ model, system: "You are Lilic, a clear concept tutor. Return only valid JSON with keys explanation (string), steps (array of 3 to 5 strings), and example (string). Ground references in the supplied saved notes and doubts. Do not claim references that were not provided.", prompt: `Subject: ${subjectName}\nConcept: ${concept}\nExisting references: ${references.length ? JSON.stringify(references) : "None found"}\nExplain the concept accurately.`, abortSignal: signal, maxRetries: 0, temperature: 0.2 }));
    const generated = z.object({ explanation: z.string(), steps: z.array(z.string()).min(1), example: z.string() }).parse(JSON.parse(result.text));
    return { specialist: "LILIC" as const, delegated: true as const, subject: subjectName, concept, references, ...generated };
  },
});

export const specialistTools = {
  ask_uzi: tool({ description: askUzi.description, inputSchema: askUzi.inputSchema, execute: (input) => askUzi.run(input) }),
  ask_kabir: tool({ description: askKabir.description, inputSchema: askKabir.inputSchema, execute: (input) => askKabir.run(input) }),
  ask_lilic: tool({ description: askLilic.description, inputSchema: askLilic.inputSchema, execute: (input) => askLilic.run(input) }),
};
