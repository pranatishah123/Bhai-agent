import type { Db } from "../lib/schemas/data";

const date = (daysFromToday: number, hour = 9): string => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromToday);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};
const examDate = (daysFromToday: number): string => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + daysFromToday);
  return d.toISOString();
};
const id = (value: string): string => value;

export const seed: Db = {
  students: [
    { id: "rohan", name: "Rohan Mehta", semester: 5, university: "MU", subjects: [{ name: "Operating Systems", examDate: examDate(4) }, { name: "Computer Networks", examDate: examDate(18) }] },
    { id: "ananya", name: "Ananya Shah", semester: 5, university: "MU", subjects: [{ name: "DBMS", examDate: examDate(2) }, { name: "Software Engineering", examDate: examDate(16) }] },
    { id: "aarav", name: "Aarav Patel", semester: 3, university: "GTU", subjects: [{ name: "Data Structures", examDate: examDate(12) }, { name: "Digital Logic", examDate: examDate(21) }] },
  ],
  materialProgress: [
    { studentId: "rohan", subject: "Operating Systems", kind: "BH_NOTES", totalUnits: 31, completedUnits: 13, unitLabel: "pages" },
    { studentId: "rohan", subject: "Operating Systems", kind: "PYQ", totalUnits: 3, completedUnits: 0, unitLabel: "papers" },
    { studentId: "rohan", subject: "Operating Systems", kind: "VIVA_IMP", totalUnits: 12, completedUnits: 4, unitLabel: "sets" },
    { studentId: "rohan", subject: "Computer Networks", kind: "BH_NOTES", totalUnits: 40, completedUnits: 28, unitLabel: "pages" },
    { studentId: "rohan", subject: "Computer Networks", kind: "PYQ", totalUnits: 4, completedUnits: 2, unitLabel: "papers" },
    { studentId: "ananya", subject: "DBMS", kind: "BH_NOTES", totalUnits: 40, completedUnits: 34, unitLabel: "pages" },
    { studentId: "ananya", subject: "DBMS", kind: "PYQ", totalUnits: 3, completedUnits: 2, unitLabel: "papers" },
    { studentId: "ananya", subject: "Software Engineering", kind: "BH_NOTES", totalUnits: 36, completedUnits: 27, unitLabel: "pages" },
    { studentId: "aarav", subject: "Data Structures", kind: "BH_NOTES", totalUnits: 40, completedUnits: 26, unitLabel: "pages" },
    { studentId: "aarav", subject: "Data Structures", kind: "PYQ", totalUnits: 4, completedUnits: 1, unitLabel: "papers" },
    { studentId: "aarav", subject: "Digital Logic", kind: "BH_NOTES", totalUnits: 32, completedUnits: 24, unitLabel: "pages" },
  ],
  readingStats: [
    { studentId: "rohan", subject: "Operating Systems", hoursRead: 3, hoursTarget: 5, streakDays: 2 },
    { studentId: "rohan", subject: "Computer Networks", hoursRead: 8, hoursTarget: 7, streakDays: 4 },
    { studentId: "ananya", subject: "DBMS", hoursRead: 7, hoursTarget: 8, streakDays: 3 },
    { studentId: "ananya", subject: "Software Engineering", hoursRead: 5, hoursTarget: 6, streakDays: 2 },
    { studentId: "aarav", subject: "Data Structures", hoursRead: 6, hoursTarget: 5, streakDays: 5 },
    { studentId: "aarav", subject: "Digital Logic", hoursRead: 4, hoursTarget: 5, streakDays: 2 },
  ],
  scoreRecords: [
    { studentId: "rohan", subject: "Operating Systems", module: "Deadlocks", type: "QUIZ", scorePct: 30 },
    { studentId: "rohan", subject: "Operating Systems", module: "Memory Management", type: "QUIZ", scorePct: 45 },
    { studentId: "rohan", subject: "Operating Systems", module: "Process Scheduling", type: "QUIZ", scorePct: 72 },
    { studentId: "rohan", subject: "Operating Systems", module: "File Systems", type: "QUIZ", scorePct: 68 },
    { studentId: "rohan", subject: "Operating Systems", module: "OS Lab 4", type: "LAB", scorePct: 82 },
    { studentId: "rohan", subject: "Operating Systems", module: "OS Lab 5", type: "LAB", scorePct: 76 },
    { studentId: "rohan", subject: "Computer Networks", module: "Network Layers", type: "QUIZ", scorePct: 74 },
    { studentId: "ananya", subject: "DBMS", module: "Normalization", type: "QUIZ", scorePct: 55 },
    { studentId: "ananya", subject: "DBMS", module: "SQL", type: "QUIZ", scorePct: 80 },
    { studentId: "ananya", subject: "DBMS", module: "Transactions", type: "QUIZ", scorePct: 72 },
    { studentId: "aarav", subject: "Data Structures", module: "Trees", type: "QUIZ", scorePct: 90 },
    { studentId: "aarav", subject: "Data Structures", module: "Graphs", type: "QUIZ", scorePct: 58 },
    { studentId: "aarav", subject: "Data Structures", module: "Stacks and Queues", type: "QUIZ", scorePct: 76 },
  ],
  artifacts: [
    { id: id("artifact-rohan-qbank"), studentId: "rohan", subject: "Operating Systems", agent: "KABIR", type: "QBANK", title: "Deadlocks QBank", createdAt: date(-1), summary: "Practice set focused on detection, prevention, and avoidance." },
    { id: id("artifact-rohan-bankers"), studentId: "rohan", subject: "Operating Systems", agent: "PLUTO", type: "NOTE", title: "Banker's Algorithm", createdAt: date(-2), summary: "Worked notes with a safe state sequence example." },
    { id: id("artifact-rohan-doubt"), studentId: "rohan", subject: "Operating Systems", agent: "LILIC", type: "DOUBT", title: "Why can a safe state still have waiting processes?", createdAt: date(-1), summary: "Clarification about safe sequences and temporary resource waits." },
    { id: id("artifact-ananya-note"), studentId: "ananya", subject: "DBMS", agent: "PLUTO", type: "NOTE", title: "Normalization", createdAt: date(-1), summary: "Concise 1NF through BCNF comparison with decomposition examples." },
    { id: id("artifact-ananya-pyq"), studentId: "ananya", subject: "DBMS", agent: "KABIR", type: "PYQ_PACK", title: "DBMS PYQs", createdAt: date(-2), summary: "Three year-wise question papers with topic tags." },
    { id: id("artifact-aarav-trees"), studentId: "aarav", subject: "Data Structures", agent: "PLUTO", type: "NOTE", title: "Trees", createdAt: date(-3), summary: "Traversal and balanced tree revision notes." },
    { id: id("artifact-aarav-graphs"), studentId: "aarav", subject: "Data Structures", agent: "KABIR", type: "QBANK", title: "Graphs QBank", createdAt: date(-1), summary: "Problems on traversal, shortest paths, and spanning trees." },
  ],
  planTasks: [
    { id: "rohan-overdue", studentId: "rohan", subject: "Operating Systems", title: "Review deadlock detection questions", dueDate: date(-1), status: "OVERDUE", source: "SEEDED" },
    { id: "rohan-m3", studentId: "rohan", subject: "Operating Systems", title: "Read Module 3 notes (10 pages)", dueDate: date(0, 18), status: "TODO", source: "SEEDED" },
    { id: "rohan-m4", studentId: "rohan", subject: "Operating Systems", title: "Finish Module 4 notes (8 pages)", dueDate: date(1, 18), status: "TODO", source: "SEEDED" },
    { id: "rohan-pyq", studentId: "rohan", subject: "Operating Systems", title: "Attempt one OS past paper", dueDate: date(2, 18), status: "TODO", source: "SEEDED" },
    { id: "rohan-cn", studentId: "rohan", subject: "Computer Networks", title: "Revise routing protocols", dueDate: date(4), status: "TODO", source: "SEEDED" },
    { id: "ananya-norm", studentId: "ananya", subject: "DBMS", title: "Revise normalization and dependencies", dueDate: date(0, 19), status: "TODO", source: "SEEDED" },
    { id: "ananya-pyq", studentId: "ananya", subject: "DBMS", title: "Attempt final DBMS past paper", dueDate: date(1, 18), status: "TODO", source: "SEEDED" },
    { id: "aarav-trees", studentId: "aarav", subject: "Data Structures", title: "Revise tree traversals", dueDate: date(2), status: "TODO", source: "SEEDED" },
    { id: "aarav-graphs", studentId: "aarav", subject: "Data Structures", title: "Practice graph traversal problems", dueDate: date(5), status: "TODO", source: "SEEDED" },
  ],
  uziRules: [
    { university: "MU", topic: "ATKT passing marks", rule: "Sample: a learner may need to meet a minimum subject threshold to clear an ATKT attempt.", verified: false, note: "Simulated sample data" },
    { university: "MU", topic: "Grace marks", rule: "Sample: a limited grace allowance may be considered near a passing boundary.", verified: false, note: "Simulated sample data" },
    { university: "MU", topic: "Promotion with ATKTs", rule: "Sample: promotion eligibility may depend on the number of uncleared subjects.", verified: false, note: "Simulated sample data" },
    { university: "MU", topic: "Revaluation", rule: "Sample: revaluation may be available after results under a published process.", verified: false, note: "Simulated sample data" },
    { university: "GTU", topic: "ATKT passing marks", rule: "Sample: a minimum subject score may be required to clear an ATKT attempt.", verified: false, note: "Simulated sample data" },
    { university: "GTU", topic: "Grace marks", rule: "Sample: limited grace may apply under examination regulations.", verified: false, note: "Simulated sample data" },
    { university: "GTU", topic: "Promotion with ATKTs", rule: "Sample: promotion may depend on the number of backlogs in a semester.", verified: false, note: "Simulated sample data" },
    { university: "GTU", topic: "Backlog examination", rule: "Sample: backlog papers may be offered in a subsequent examination cycle.", verified: false, note: "Simulated sample data" },
  ],
};
