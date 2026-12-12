// Browser-safe types mirroring docs/API.md. Never import server code here.

export interface SubjectSummary {
  name: string;
  examDate: string;
}

export interface StudentSummary {
  id: string;
  name: string;
  semester: number;
  university: string;
  subjects: SubjectSummary[];
}

export type ChatRole = "user" | "assistant";

export interface HistoryEntry {
  role: ChatRole;
  content: string;
}

// ---------- Action cards ----------

export type ActionCardType =
  | "SCHEDULE_REVISION"
  | "OPEN_PLUTO_NOTE"
  | "OPEN_KABIR_PACK"
  | "START_QUIZ"
  | "ASK_UZI_RULE";

export interface ScheduleTask {
  title: string;
  dueDate: string;
}

export interface ActionCard {
  id: string;
  type: ActionCardType;
  label: string;
  payload: Record<string, unknown> & { type: ActionCardType };
}

// ---------- Trace ----------

export interface ToolTrace {
  name: string;
  args: Record<string, unknown>;
  latencyMs: number;
  ok: boolean;
  error?: string;
}

export interface TokenUsage {
  inputTokens: number | null;
  outputTokens: number | null;
  totalTokens: number | null;
}

export interface Trace {
  toolsCalled: ToolTrace[];
  totalLatencyMs: number;
  tokenUsage: TokenUsage | null;
  estimatedCostUsd: number | null;
  modelUsed: string;
  fallbackTriggered: boolean;
  cacheHit: boolean;
}

// ---------- Stream events (NDJSON from POST /api/bhai) ----------

export interface ToolStepEvent {
  type: "tool-step";
  name: string;
  status: "running" | "done";
  args: Record<string, unknown>;
  latencyMs?: number;
  ok?: boolean;
}

export interface TextEvent {
  type: "text";
  text: string;
}

export interface ActionCardsEvent {
  type: "action-cards";
  cards: ActionCard[];
}

export interface TraceEvent {
  type: "trace";
  trace: Trace;
}

export interface ErrorEvent {
  type: "error";
  message?: string;
  error?: string;
}

export type StreamEvent =
  | ToolStepEvent
  | TextEvent
  | ActionCardsEvent
  | TraceEvent
  | ErrorEvent;

// ---------- Snapshot (GET /api/students/[id]) ----------

export interface PlanTask {
  id: string;
  studentId: string;
  subject: string;
  title: string;
  dueDate: string;
  status: string;
  source: string;
}

export interface MaterialProgress {
  kind: "BH_NOTES" | "PYQ" | "VIVA_IMP" | "QBANK";
  percentCompleted: number;
  remainingUnits: number;
  unitLabel: "pages" | "papers" | "sets";
}

export interface SubjectProgress {
  subject: string;
  materials: MaterialProgress[];
  reading: { hoursRead: number; hoursTarget: number; streakDays: number } | null;
}

export interface ModuleScore {
  module: string;
  quizScores: number[];
  labScores: number[];
  averageScorePct: number;
  weak: boolean;
}

export interface SubjectWeakness {
  subject: string;
  modules: ModuleScore[];
}

export interface Artifact {
  id: string;
  agent: "PLUTO" | "KABIR" | "LILIC";
  type: string;
  title: string;
  createdAt: string;
  summary: string;
}

export interface SubjectArtifacts {
  subject: string;
  artifacts: Artifact[];
}

export interface ExamInfo {
  subject: string;
  examDate: string;
  daysUntilExam: number;
}

export interface StudyPlan {
  studentId: string;
  range: "week";
  upcomingTasks: PlanTask[];
  overdueTasks: PlanTask[];
  exams: ExamInfo[];
}

export interface Snapshot {
  studentId: string;
  progress: { studentId: string; subjects: SubjectProgress[] };
  weakTopics: { studentId: string; subjects: SubjectWeakness[] };
  artifacts: { studentId: string; subjects: SubjectArtifacts[] };
  plan: StudyPlan;
}

// ---------- Action result (POST /api/bhai/action) ----------

export interface ActionResponse {
  result: unknown;
  plan: PlanTask[];
}