Task : Build "Bhai": The Agentic Study Orchestrator
1. Context & Goal
BrainHeaters has separate student modules (Study Materials, Quizzes/Labs, Study Planner)
and specialist AI agents (Lilic for doubts, Pluto for notes, Kabir for QBanks/PYQs, Uzi for
university/ATKT rules) but they don't talk to each other.
Build Bhai, an agentic Super-Agent in Next.js (App Router + TypeScript) that inspects a
student's real data via tool-calling, references what they already created in Pluto/Kabir/Lilic,
delegates to specialists, and streams grounded answers with clickable Action Cards.

2. Example: How One Query Should Work (Step-by-Step)
Example: How One Query Should Work (Step-by-Step)
Imagine a student (Persona: "Rohan", Sem 5, has an ATKT in Operating
Systems, exam in 4 days) clicks:
"How can I clear my ATKT in Operating Systems?"
1. Bhai decides which tools to call (without dumping the whole DB into the
prompt):
○ get_student_progress("rohan", "OS") → sees 42% of OS
BH Notes read (18 pages left in Modules 3 & 4) and 0/3 PYQs
done.
○ get_weak_topics("rohan", "OS") → sees 30% score in
Module 3: Deadlocks and 45% in Module 4: Memory
Management.
○ get_agent_artifacts("rohan", "OS") → sees Rohan
already generated a Kabir QBank on Deadlocks and saved 1 Pluto
Note on Banker's Algorithm 2 days ago.
○ get_study_plan("rohan", "3days") → sees 1 overdue task
and available study slots before the exam.

○ Specialist Handoff (Uzi): Checks MU/GTU ATKT passing & grace-
mark rules for clearing the backlog.

2. UI shows live progress pills while thinking:
○ ✓ Checking OS material progress & remaining
pages...
○ ✓ Checking OS quiz & lab scores...
○ ✓ Looking up your Pluto notes & Kabir packs...

○ ✓ Consulting Uzi on ATKT passing rules...
3. Bhai streams a grounded, step-by-step recovery answer citing Rohan's
exact numbers (42% read, 18 pages left, 30% in Deadlocks),
referencing his existing Pluto note and Kabir QBank, and renders
clickable Action Cards:
○ [ + Add 3-Day OS ATKT Recovery Plan ] (saves tasks to
DB and updates the right-side "My Plan" panel immediately)
○ [ Open Saved Pluto Note: Banker's Algorithm ]
○ [ Start Module 3 Practice Quiz ]

3. Self-Seeded Dataset (You Design It)
Design and seed your own realistic sample dataset (SQLite, MongoDB, or JSON) with 2–3
student personas (e.g., an At-Risk Student and an Exam-Week Student), including:
● Study Material Progress: % read & remaining pages/materials (BH Notes, PYQs, VIVA
IMPs).
● Weak Subjects & Modules: Quiz + lab scores per module.
● Saved Agent Work: Existing Pluto notes, Kabir QBank/PYQ packs, and Lilic doubts.
● Study Plan: Upcoming/overdue tasks & exam dates.
Add a 1-click Persona Switcher in the UI so reviewers can test immediately after npm run
dev.

4. Mandatory Requirements
A. Backend Agent Tools (Validated with Zod)
Every tool must validate both inputs and outputs with Zod:
1. get_student_progress(studentId, subject?)
Returns subject-by-subject & material-by-material completion (% completed, pages/
materials remaining for BH Notes, PYQs, VIVA, QBanks), reading hours vs. target,
and study streak.
2. get_weak_topics(studentId, subject?)
Aggregates quiz + lab scores by subject & module to pinpoint the student's weakest
subjects and modules.
3. get_agent_artifacts(studentId, subject?)
Fetches what the student has already created in Pluto (notes), Kabir (generated

QBanks, PYQs, VIVA IMPs, Formula Lists), and Lilic (recent doubts) so Bhai builds on
their existing work.
4. get_study_plan(studentId, range)
Fetches upcoming tasks, overdue tasks, and exam dates (today, 3days, week).
5. mutate_study_plan_or_recommend_action(studentId, action)
Either inserts a targeted revision block into the student's persisted study plan OR
returns a structured Action Card payload (SCHEDULE_REVISION, OPEN_PLUTO_NOTE,
OPEN_KABIR_PACK, START_QUIZ, ASK_UZI_RULE).
B. Specialist Delegation (At Least 1 Handoff)
When a student asks a university-rule question (e.g., "Am I eligible if I have 2 ATKTs?") or asks
to generate a new QBank/concept breakdown, Bhai must visibly route/delegate to a specialist
handler (Uzi for university/ATKT rules, Kabir for QBank/IMP packs, or Lilic for deep concept
doubts) rather than giving a generic LLM answer.
C. LLM Reliability & Observability
● Timeout + Automatic Fallback: Wrap LLM calls with a request timeout and automatic
fallback between at least 2 models or providers (e.g., OpenRouter / OpenAI / Groq /
Gemini).
● Per-Turn Agent Trace: Record and return { toolsCalled[], totalLatencyMs,
tokenUsage, estimatedCostUsd, fallbackTriggered } for every assistant
message.
D. Frontend UI (Clean 2-Column Workspace)
● Left/Main Panel - Chat with Bhai:
○ 6 clickable starter prompts (auto-filling [Subject Name] from the active
persona's subjects):

1. "Plan my next 3 days for Operating Systems"
2. "What should I study for [Subject Name]?"
3. "How much should I study for [Subject Name]?"
4. "How can I clear my ATKT in [Subject Name]?"
5. "Where am I weak right now and what should I fix first?" (tests cross-subject ranking)
6. "What notes or Kabir packs have I already made for [Subject Name]?" (tests Pluto/Kabir/
Lilic artifact lookup

○ Live tool-step pills during streaming (clearly separating checking tools from
streaming answer).
○ Interactive Action Cards that update real persisted state when clicked.

○ Developer Trace Drawer / Modal on each message showing tools called,
arguments, latency, and cost.

● Right Side Panel — "Student Snapshot & My Plan":
○ Subject & Material Progress: Completion % and remaining pages/materials per
subject.
○ Weak Subjects & Modules: Highlighted badges for low-scoring modules.
○ Saved Agent Work: Existing Pluto Notes, Kabir Packs, and Lilic Doubts.
Live Study Plan: Today's & upcoming tasks (must update immediately when an Action Card is
clicked and survive a page refresh).

5. Optional (Bonus) Requirements
● Prompt/Tool Eval Script: A CLI or Vitest script running 8 test prompts and asserting
that Bhai calls the expected tools (e.g., get_agent_artifacts +
get_weak_topics) and never hallucinates scores or notes not in tool output.
● Short-TTL Response Cache: Cache identical telemetry/FAQ queries with a
cacheHit: true badge in the Trace Drawer.

6. Tech & Submission
● Stack: Next.js (App Router), TypeScript (strict: true), Tailwind CSS, Zod, Vercel AI
SDK (ai) or OpenAI/OpenRouter tool-calling or any other free ai tool allowed. Clean
separation (lib/agent/, app/api/bhai/, components/). Never expose API keys to
the client.
● Submit:
1. GitHub Repo (.env.example, zero secrets, self-seeded data, README.md with
architecture diagram & <3 min setup).
2. 2–3 Min Loom Video showing: persona switch + multi-tool query referencing
material progress & Pluto/Kabir work, Action Card mutating the side panel,
simulated fallback, and the Trace drawer.