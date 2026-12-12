<div align="center">

# 🧠 Bhai: The Agentic Study Orchestrator

**One super-agent that inspects a student's real data, delegates to specialist agents, and streams grounded answers with clickable Action Cards that change persisted state.**

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Zod](https://img.shields.io/badge/Zod-4-3E67B1?style=for-the-badge&logo=zod&logoColor=white)
![Vercel AI SDK](https://img.shields.io/badge/Vercel_AI_SDK-7-000000?style=for-the-badge&logo=vercel&logoColor=white)
![OpenRouter](https://img.shields.io/badge/OpenRouter-primary-6467F2?style=for-the-badge)
![Gemini](https://img.shields.io/badge/Google_Gemini-fallback-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-tests-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)

**🎥 Demo video:** [Watch the 3-minute Loom walkthrough](https://www.loom.com/share/db26930bfd5747d28c98416f54b01734)

</div>

---

## ✨ What Bhai does

BrainHeaters has separate modules (materials, quizzes, planner) and specialist agents (**Lilic** for doubts, **Pluto** for notes, **Kabir** for QBanks/PYQs, **Uzi** for university rules). They don't talk to each other.

Bhai connects them. Given a question like *"How can I clear my ATKT in Operating Systems?"*, Bhai:

1. **Decides which tools to call** and fetches only the data it needs. It never dumps the database into the prompt.
2. **Reads the student's real numbers**: material progress, quiz and lab scores, saved Pluto/Kabir/Lilic work, and the study plan.
3. **Delegates to a specialist** (Uzi, Kabir or Lilic) and shows the handoff live.
4. **Streams a grounded answer** that cites the student's exact numbers.
5. **Offers Action Cards** that write to the persisted plan and update the side panel immediately.
6. **Records a per-turn trace** (tools, arguments, latency, tokens, cost, fallback).

<p align="center">
  <img src="docs/images/chat-tools.png" alt="Live tool-step pills while Bhai works" width="900"/>
</p>

<p align="center">
  <img src="docs/images/chat-answer.png" alt="Grounded answer with Action Cards" width="900"/>
</p>

---

## 🚀 Quick start (under 3 minutes)

**Requirements:** Node.js 22+, plus a free [OpenRouter](https://openrouter.ai) key and a free [Google AI Studio](https://aistudio.google.com) key.

```bash
git clone https://github.com/pranatishah123/Bhai-agent.git
cd Bhai-agent
npm install
cp .env.example .env.local        # Windows: copy .env.example .env.local
```

Open `.env.local` and fill in the four required values:

```env
OPENROUTER_API_KEY=your_openrouter_key
GOOGLE_GENERATIVE_AI_API_KEY=your_google_key
PRIMARY_MODEL=<an OpenRouter model id that supports tool calling>
FALLBACK_MODEL=<a Google Gemini model id>
```

Pick model ids from [openrouter.ai/models](https://openrouter.ai/models) (filter by tool calling) and [ai.google.dev](https://ai.google.dev/gemini-api/docs/models). Then run:

```bash
npm run dev
```

Open **http://localhost:3000**. The dataset is already seeded, and a one-click **Persona Switcher** is at the top right. Use **Reset demo** at any time to restore the seed data.

> API keys are read only on the server. They are never sent to the browser.

---

## 🏗️ Architecture

```mermaid
flowchart TD
    subgraph Browser["Browser (components/ + lib/client/)"]
        UI["Chat panel<br/>starter prompts, tool pills, Action Cards"]
        SNAP["Snapshot panel<br/>progress, weak topics, saved work, My Plan"]
        TRACE["Trace drawer"]
    end

    subgraph Server["Next.js route handlers (app/api/)"]
        CHAT["POST /api/bhai<br/>NDJSON stream"]
        ACT["POST /api/bhai/action"]
        STU["GET /api/students and /api/students/:id"]
    end

    subgraph Agent["Agent layer (lib/agent/)"]
        ORCH["Orchestrator<br/>streamText + multi-step tool calling"]
        FB["Primary model with timeout,<br/>automatic fallback model"]
        CACHE["Short-TTL response cache"]
    end

    subgraph Tools["Zod-validated tools (lib/tools/)"]
        T1["get_student_progress"]
        T2["get_weak_topics"]
        T3["get_agent_artifacts"]
        T4["get_study_plan"]
        T5["mutate_study_plan_or_recommend_action"]
    end

    subgraph Spec["Specialist handoffs (lib/agent/specialists.ts)"]
        UZI["ask_uzi<br/>university rules (simulated data)"]
        KAB["ask_kabir<br/>QBank / IMP generation"]
        LIL["ask_lilic<br/>concept breakdown"]
    end

    DB[("data/db.json<br/>validated JSON store")]

    UI --> CHAT
    UI --> ACT
    SNAP --> STU
    TRACE -.-> UI
    CHAT --> CACHE --> ORCH
    ORCH --> FB
    ORCH --> T1 & T2 & T3 & T4 & T5
    ORCH --> UZI & KAB & LIL
    ACT --> T5
    STU --> T1 & T2 & T3 & T4
    T1 & T2 & T3 & T4 & T5 --> DB
    UZI & KAB & LIL --> DB
```

### One turn, step by step

```mermaid
sequenceDiagram
    actor S as Student
    participant UI as Chat UI
    participant API as /api/bhai
    participant O as Orchestrator
    participant M as Model (primary, then fallback)
    participant T as Tools and Specialists
    participant D as data/db.json

    S->>UI: "How can I clear my ATKT in OS?"
    UI->>API: studentId, message, history
    API->>O: start turn
    O->>M: prompt + tool definitions
    loop until the model has what it needs
        M-->>O: call a tool (for example get_weak_topics)
        O-->>UI: tool-step running
        O->>T: run with Zod-validated input
        T->>D: read
        T-->>O: Zod-validated output
        O-->>UI: tool-step done
        O->>M: tool result
    end
    M-->>O: streamed answer text
    O-->>UI: text chunks
    O-->>UI: action-cards
    O-->>UI: trace (tools, latency, tokens, cost, fallback)
    S->>UI: clicks an Action Card
    UI->>API: POST /api/bhai/action
    API->>D: write plan tasks
    UI->>UI: My Plan refreshes immediately
```

---

## 🧰 Tools (all validate input **and** output with Zod)

| Tool | Inputs | Returns |
|---|---|---|
| `get_student_progress` | `studentId`, `subject?` | Per-subject material completion, remaining pages/papers/sets, reading hours vs target, streak |
| `get_weak_topics` | `studentId`, `subject?` | Quiz and lab scores per module, averages, weak flags, ranked weakest first |
| `get_agent_artifacts` | `studentId`, `subject?` | Saved Pluto notes, Kabir packs, Lilic doubts with titles, dates, summaries |
| `get_study_plan` | `studentId`, `range` (`today` / `3days` / `week`) | Upcoming and overdue tasks, exams with `daysUntilExam` |
| `mutate_study_plan_or_recommend_action` | `studentId`, `operation` | Either returns 1 to 3 Action Card payloads, or inserts plan tasks |

Every tool runs through one wrapper (`lib/tools/define.ts`) that parses the input, runs the logic, parses the output, and returns `{ ok, data | error, meta }`. Unknown students or subjects return a clear error. Nothing is invented.

## 🤝 Specialist delegation

| Specialist | Triggered by | How it works |
|---|---|---|
| **Uzi** | University or ATKT rule questions | Looks up matching sample rules for the student's university. **No LLM, no invention.** Always returns `verified: false` with a "simulated sample data" note. |
| **Kabir** | "Generate important questions for…" | Reads existing Kabir packs, finds what is not covered yet, then asks an LLM for new practice questions. Existing and new items are kept separate. |
| **Lilic** | "I don't understand…" | Reads related Pluto notes and Lilic doubts, then asks an LLM for an explanation, steps and an example. References the existing note when there is one. |

The handoff is visible in the UI as a violet pill, and in the trace.

## 🎯 Action Cards

| Card | What a click does |
|---|---|
| `SCHEDULE_REVISION` | **Writes real tasks** (source `BHAI`) into `data/db.json`. My Plan updates instantly and survives a refresh. |
| `OPEN_PLUTO_NOTE` | Looks up and returns the saved Pluto note record |
| `OPEN_KABIR_PACK` | Looks up and returns the saved Kabir pack record |
| `START_QUIZ` | Returns a subject/module action object (no quiz engine in this proof of concept) |
| `ASK_UZI_RULE` | Returns a topic action object (does not call Uzi again) |

Applying the same card twice is idempotent, and duplicate tasks (same student, subject, title and due date) are rejected.

<p align="center">
  <img src="docs/images/plan.png" alt="My Plan with Bhai-tagged tasks" width="420"/>
  <img src="docs/images/saved-work.png" alt="Saved agent work from Pluto, Kabir and Lilic" width="420"/>
</p>

---

## 🔍 Reliability and observability

- **Timeout + automatic fallback.** The primary model (OpenRouter) has a 45-second timeout. On failure, the turn is retried on the fallback model (Google Gemini). Fallback only happens if no answer text has been streamed yet, so the user never sees a half-answer duplicated.
- **Simulate a failure** from the UI with the *"Simulate primary model failure"* checkbox, or server-side with `SIMULATE_PRIMARY_FAILURE=true`.
- **Per-turn trace** returned with every assistant message:

```json
{
  "toolsCalled": [{ "name": "get_weak_topics", "args": {}, "latencyMs": 325, "ok": true }],
  "totalLatencyMs": 0,
  "tokenUsage": { "inputTokens": 0, "outputTokens": 0, "totalTokens": 0 },
  "estimatedCostUsd": null,
  "modelUsed": "provider:model-id",
  "fallbackTriggered": false,
  "cacheHit": false
}
```

Token counts are whatever the AI SDK reports; missing values stay `null`. **Cost is never invented**: `estimatedCostUsd` is computed only when you set `PRIMARY_PRICE_*` / `FALLBACK_PRICE_*` (USD per million tokens) in `.env.local`, and is `null` otherwise.

- **Short-TTL cache.** Identical first-turn questions are cached for 60 seconds (max 50 entries). The key includes a hash of `data/db.json`, so any plan change invalidates it. A hit replays the stored events and shows `cacheHit: true` in the trace. Tokens and cost are `null` on a hit.

<p align="center">
  <img src="docs/images/trace.png" alt="Developer trace drawer" width="480"/>
</p>

---

## 📡 API

| Route | Purpose |
|---|---|
| `POST /api/bhai` | Chat turn. Body: `{ studentId, message, history?, simulateFailure? }`. Streams **NDJSON** |
| `POST /api/bhai/action` | Apply an Action Card. Body: `{ studentId, card }`. Returns `{ result, plan }` |
| `GET /api/students` | List the seeded personas |
| `GET /api/students/[id]` | Snapshot: progress, weak topics, artifacts, plan |
| `POST /api/reset` | Restore the seed data |

Stream events, in order: `tool-step` (running, then done, per tool) → `text` chunks → `action-cards` → `trace`. On failure, an `error` event is sent before the final events. Details are in [`docs/API.md`](docs/API.md).

---

## 👥 Seeded personas

All dates are generated relative to today when the data is seeded.

| Persona | Situation | Highlights |
|---|---|---|
| **Rohan Mehta** (Sem 5, MU) | At-risk | OS exam in days, BH Notes 42% (18 pages left), PYQs 0/3, Deadlocks 30%, Memory Management 45%, 1 overdue task, saved Pluto note on Banker's Algorithm, Kabir Deadlocks QBank |
| **Ananya Shah** (Sem 5, MU) | Exam week | DBMS exam in 2 days, notes 85%, PYQs 2/3, Normalization 55%, SQL 80% |
| **Aarav Patel** (Sem 3) | Consistent | Data Structures exam in 12 days, notes 65%, PYQs 1/4, Trees 90%, Graphs 58% |

---

## ✅ Tests and evaluation

```bash
npm test          # Vitest: tool validation, idempotency, cache key/TTL/invalidation
npm run smoke     # smoke-test every tool against the seed data
npm run eval      # 8 real prompts through the orchestrator (uses your API keys)
```

`npm run eval` asserts that each prompt calls the expected tools successfully (for example, the ATKT question must call `ask_uzi`, the Deadlocks question must call `ask_kabir`, the Normalization question must call `ask_lilic`) and runs a **grounding check**: every percentage and every "N pages / papers / sets / hours" figure in the answer must exist in the raw output of a tool called in that turn, and quoted note/pack titles must exist in `get_agent_artifacts`. It retries a rate-limit once, and resets the data when finished.

---

## 🗂️ Project structure

```
app/
  api/bhai/            chat stream + action route
  api/students/        persona list + snapshot
  api/reset/           restore seed data
components/
  chat/                chat panel, bubbles, tool pills, Action Cards, trace drawer
  snapshot/            progress, weak topics, saved work, My Plan
  ui/                  badge, section
lib/
  agent/               orchestrator, prompts, specialists, models, fallback, cache
  tools/               the five Zod-validated tools + defineTool wrapper
  schemas/ db/         data schemas and the validated JSON store
  client/              browser-only types, API helpers, hooks (never imports server code)
data/                  seed.ts and the seeded db.json
scripts/               seed, smoke, eval, chat diagnostics
tests/                 Vitest suites
docs/                  API.md, SPEC.md, images
```

---

## ⚠️ Honest limitations

- **Uzi's rules are simulated.** They are hardcoded sample data in `data/seed.ts`, always marked `verified: false`. They are not real university policy, and Bhai says so in its answers.
- **Kabir and Lilic are lightweight handlers**, not the real BrainHeaters agents: they read the student's saved work and call an LLM with prompts and JSON parsing.
- **`START_QUIZ` and `ASK_UZI_RULE` cards return action descriptors** only; there is no quiz engine behind them.
- **Persistence is a local JSON file** (atomic write via temp file and rename), chosen so reviewers can run the project with zero setup. A production version would use a real database (for example PostgreSQL or DynamoDB).
- **The response cache and the action-card idempotency map are in memory**, so they are per process and reset on restart.
- **The model decides which tools to call**, so the exact set can vary between runs; the trace always shows what actually ran.

## 🔭 Next steps

Swap the JSON store for a database, replace the Kabir and Lilic handlers with calls to the real services, wire Uzi to a verified rules source, and add authentication so `studentId` comes from the session instead of the persona switcher.

---

## 🙏 Credits

Background photo by Gery Wibowo on [Unsplash](https://unsplash.com). Icons by [Lucide](https://lucide.dev).

<div align="center">

Built by **Pranati Shah** for the BrainHeaters AI Full-Stack Developer pre-selection task.

</div>
