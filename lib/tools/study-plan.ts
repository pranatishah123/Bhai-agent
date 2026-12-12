import { z } from "zod";
import { defineTool } from "./define";
import { getStudentAndSubjects, DateString } from "./shared";

const Input = z.object({ studentId: z.string().trim().min(1), range: z.enum(["today", "3days", "week"]) });
const Output = z.object({ studentId: z.string(), range: z.enum(["today", "3days", "week"]), upcomingTasks: z.array(z.object({ id: z.string(), subject: z.string(), title: z.string(), dueDate: DateString, status: z.enum(["TODO", "DONE", "OVERDUE"]), source: z.enum(["SEEDED", "BHAI"]) })), overdueTasks: z.array(z.object({ id: z.string(), subject: z.string(), title: z.string(), dueDate: DateString, status: z.enum(["TODO", "DONE", "OVERDUE"]), source: z.enum(["SEEDED", "BHAI"]) })), exams: z.array(z.object({ subject: z.string(), examDate: DateString, daysUntilExam: z.number().int() })) });
export const getStudyPlan = defineTool({
  name: "get_study_plan", description: "Get overdue and upcoming study tasks plus exams in the selected time range.", inputSchema: Input, outputSchema: Output,
  async execute({ studentId, range }) {
    const { db, student } = await getStudentAndSubjects(studentId);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = range === "today" ? 0 : range === "3days" ? 3 : 7;
    const end = new Date(today);
    end.setDate(end.getDate() + days + 1);
    const studentTasks = db.planTasks.filter((task) => task.studentId === studentId);
    const overdueTasks = studentTasks.filter((task) => task.status === "OVERDUE" || (task.status === "TODO" && new Date(task.dueDate) < today));
    const upcomingTasks = studentTasks.filter((task) => task.status !== "OVERDUE" && new Date(task.dueDate) >= today && new Date(task.dueDate) < end);
    const calendarDayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000;
    const exams = student.subjects.filter((item) => new Date(item.examDate) >= today && new Date(item.examDate) < end).map((item) => {
      const examDate = new Date(item.examDate);
      const daysUntilExam = calendarDayNumber(examDate) - calendarDayNumber(now);
      return { subject: item.name, examDate: item.examDate, daysUntilExam };
    });
    return { studentId, range, upcomingTasks, overdueTasks, exams };
  },
});
