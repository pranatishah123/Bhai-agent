# API

The API runs in the Next.js app at `http://localhost:3000`. The examples below reflect the current route handlers and schemas.

## Routes

### `POST /api/bhai`

Request JSON:

```json
{
  "studentId": "rohan",
  "message": "How can I clear my ATKT in Operating Systems?",
  "history": []
}
```

`studentId` and `message` are required nonempty strings. `history` is optional and defaults to `[]`; each entry is `{ "role": "user" | "assistant", "content": string }`.

Success responds as a streamed sequence of newline-delimited JSON (NDJSON) objects, described below. Invalid JSON or body fields return HTTP 400:

```json
{"error":"Invalid request body","issues":[{"path":"studentId","message":"Too small: expected string to have >=1 characters"}]}
```

### `POST /api/bhai/action`

Request JSON:

```json
{
  "studentId": "rohan",
  "card": {
    "id": "d568e242-56a5-43fb-90e0-da5a1b6718e4",
    "type": "SCHEDULE_REVISION",
    "label": "Schedule: Review deadlocks",
    "payload": {
      "type": "SCHEDULE_REVISION",
      "subject": "Operating Systems",
      "title": "Review deadlocks",
      "dueDate": "2026-12-13T09:00:00.000Z",
      "tasks": [
        { "title": "Revise Deadlocks", "dueDate": "2026-12-12T09:00:00.000Z" },
        { "title": "Practice Deadlocks questions", "dueDate": "2026-12-13T09:00:00.000Z" }
      ]
    }
  }
}
```

`card` must match the Action Card shape below. On success, the route returns the applied result and the student's current plan:

```json
{
  "result": {
    "kind": "TASKS_ADDED",
    "tasks": [
      {
        "id": "d568e242-56a5-43fb-90e0-da5a1b6718e4",
        "studentId": "rohan",
        "subject": "Operating Systems",
        "title": "Revise Deadlocks",
        "dueDate": "2026-12-12T09:00:00.000Z",
        "status": "TODO",
        "source": "BHAI"
      },
      {
        "id": "d568e242-56a5-43fb-90e0-da5a1b6718e4:1",
        "studentId": "rohan",
        "subject": "Operating Systems",
        "title": "Practice Deadlocks questions",
        "dueDate": "2026-12-13T09:00:00.000Z",
        "status": "TODO",
        "source": "BHAI"
      }
    ]
  },
  "plan": [
    {
      "id": "d568e242-56a5-43fb-90e0-da5a1b6718e4",
      "studentId": "rohan",
      "subject": "Operating Systems",
      "title": "Revise Deadlocks",
      "dueDate": "2026-12-12T09:00:00.000Z",
      "status": "TODO",
      "source": "BHAI"
    },
    {
      "id": "d568e242-56a5-43fb-90e0-da5a1b6718e4:1",
      "studentId": "rohan",
      "subject": "Operating Systems",
      "title": "Practice Deadlocks questions",
      "dueDate": "2026-12-13T09:00:00.000Z",
      "status": "TODO",
      "source": "BHAI"
    }
  ]
}
```

The success response's `result` depends on card type:

- `SCHEDULE_REVISION`: `{ "kind": "TASKS_ADDED", "tasks": PlanTask[] }`. When `payload.tasks` is present, one `PlanTask` is created for each entry. The returned `tasks` array contains each created task, with IDs based on the card ID (`card.id` for the first task, then `card.id:<zero-based index>` for later tasks).
- `OPEN_PLUTO_NOTE` or `OPEN_KABIR_PACK`: the matching `Artifact` object.
- `START_QUIZ`: `{ "subject": string, "module": string, "action": "START_QUIZ" }`.
- `ASK_UZI_RULE`: `{ "topic": string, "action": "ASK_UZI_RULE" }`.

`plan` is always the full plan-task array for that student. Invalid cards or failed actions return HTTP 400 with `{ "error": string }`. Applying the same schedule card ID again returns the same tasks rather than inserting duplicates.

### `GET /api/students`

No request body. Returns the three persona records with their identity, semester, university, and subjects:

```json
{
  "students": [
    {
      "id": "rohan",
      "name": "Rohan Mehta",
      "semester": 5,
      "university": "MU",
      "subjects": [
        { "name": "Operating Systems", "examDate": "<ISO date-time generated at seed import>" },
        { "name": "Computer Networks", "examDate": "<ISO date-time generated at seed import>" }
      ]
    }
  ]
}
```

The returned array contains all three personas: `rohan`, `ananya`, and `aarav`. The abbreviated example shows Rohan's record; exam dates are generated relative to the date the seed module is loaded.

### `GET /api/students/[id]`

No request body. Replace `[id]` with one of `rohan`, `ananya`, or `aarav`. A successful response combines the existing data tools' output:

```json
{
  "studentId": "rohan",
  "progress": { "studentId": "rohan", "subjects": [] },
  "weakTopics": { "studentId": "rohan", "subjects": [] },
  "artifacts": { "studentId": "rohan", "subjects": [] },
  "plan": {
    "studentId": "rohan",
    "range": "week",
    "upcomingTasks": [],
    "overdueTasks": [],
    "exams": []
  }
}
```

The arrays in this shape example are abbreviated; actual values come from the seeded or persisted data.

The arrays are populated from the student's data. Their item shapes are:

```ts
progress.subjects: Array<{
  subject: string;
  materials: Array<{ kind: "BH_NOTES" | "PYQ" | "VIVA_IMP" | "QBANK"; percentCompleted: number; remainingUnits: number; unitLabel: "pages" | "papers" | "sets" }>;
  reading: { hoursRead: number; hoursTarget: number; streakDays: number } | null;
}>;
weakTopics.subjects: Array<{ subject: string; modules: Array<{ module: string; quizScores: number[]; labScores: number[]; averageScorePct: number; weak: boolean }> }>;
artifacts.subjects: Array<{ subject: string; artifacts: Array<{ id: string; agent: "PLUTO" | "KABIR" | "LILIC"; type: string; title: string; createdAt: string; summary: string }> }>;
plan: { studentId: string; range: "week"; upcomingTasks: PlanTask[]; overdueTasks: PlanTask[]; exams: Array<{ subject: string; examDate: string; daysUntilExam: number }> };
```

An invalid ID format returns HTTP 400 with `{ "error": "Invalid student ID." }`. An unknown student returns HTTP 404 with an error message from the data tool.

### `POST /api/reset`

No request body. Replaces `data/db.json` with the imported seed and returns:

```json
{
  "ok": true,
  "students": [
    { "id": "rohan", "name": "Rohan Mehta", "semester": 5, "university": "MU", "subjects": [{ "name": "Operating Systems", "examDate": "<ISO date-time generated at seed import>" }, { "name": "Computer Networks", "examDate": "<ISO date-time generated at seed import>" }] },
    { "id": "ananya", "name": "Ananya Shah", "semester": 5, "university": "MU", "subjects": [{ "name": "DBMS", "examDate": "<ISO date-time generated at seed import>" }, { "name": "Software Engineering", "examDate": "<ISO date-time generated at seed import>" }] },
    { "id": "aarav", "name": "Aarav Patel", "semester": 3, "university": "GTU", "subjects": [{ "name": "Data Structures", "examDate": "<ISO date-time generated at seed import>" }, { "name": "Digital Logic", "examDate": "<ISO date-time generated at seed import>" }] }
  ]
}
```

Each `subjects` array contains that persona's seeded subjects and ISO exam dates.

## Bhai stream format

`POST /api/bhai` responds with `Content-Type: application/x-ndjson; charset=utf-8`. Each line is one JSON event followed by `\n`. Read the response body with `fetch()` and a `ReadableStream` reader, decode chunks, buffer incomplete lines, and `JSON.parse` each complete line.

This endpoint does **not** use the AI SDK UI message stream protocol. The current `useChat` helper from `@ai-sdk/react` cannot consume this response directly; use `fetch` plus the native stream reader unless the server protocol is changed or adapted.

Send `studentId` in the POST JSON body, alongside `message` and optional `history`, as shown in the route example.

Every event type emitted by the route/generator is listed here. Tool calls and results are represented by `tool-step` events; the stream does not contain separate raw `tool-call` or `tool-result` event types.

### Tool call started

```json
{
  "type": "tool-step",
  "name": "get_student_progress",
  "status": "running",
  "args": { "studentId": "rohan", "subject": "Operating Systems" }
}
```

### Tool result completed

```json
{
  "type": "tool-step",
  "name": "get_student_progress",
  "status": "done",
  "args": { "studentId": "rohan", "subject": "Operating Systems" },
  "latencyMs": 19.8,
  "ok": true
}
```

The done event does not include the tool's data payload. The final trace records call arguments, duration, success status, and (on failure) a sanitized error message; it does not contain the tool's data payload.

### Text

```json
{ "type": "text", "text": "Your main practice gap is the unfinished past papers." }
```

Text events contain model-generated final answer text, so their `text` value varies. Depending on the generated output, text can be emitted in more than one event.

### Action cards

```json
{
  "type": "action-cards",
  "cards": [
    {
      "id": "d568e242-56a5-43fb-90e0-da5a1b6718e4",
      "type": "OPEN_KABIR_PACK",
      "label": "Open Kabir pack",
      "payload": { "type": "OPEN_KABIR_PACK", "artifactId": "artifact-rohan-qbank" }
    }
  ]
}
```

This event is emitted even when there are no cards; then `cards` is `[]`.

### Trace

```json
{
  "type": "trace",
  "trace": {
    "toolsCalled": [
      {
        "name": "get_agent_artifacts",
        "args": { "studentId": "rohan", "subject": "Operating Systems" },
        "latencyMs": 12.4,
        "ok": false,
        "error": "Unknown subject \"Unknown\" for student \"rohan\"."
      }
    ],
    "totalLatencyMs": 1234.5,
    "tokenUsage": { "inputTokens": 1200, "outputTokens": 220, "totalTokens": 1420 },
    "estimatedCostUsd": null,
    "modelUsed": "openrouter:configured-model-id",
    "fallbackTriggered": false,
    "cacheHit": false
  }
}
```

`trace` has these fields:

- `toolsCalled`: array of `{ name, args, latencyMs, ok, error? }`; `error` appears only on failure and is shortened/redacted.
- `totalLatencyMs`: total turn duration in milliseconds.
- `tokenUsage`: `{ inputTokens, outputTokens, totalTokens }` with each count either a number or `null`, or `null` if SDK usage is unavailable.
- `estimatedCostUsd`: number when price variables and SDK counts are available; otherwise `null`. Current code selects `PRIMARY_PRICE_IN_PER_M` / `PRIMARY_PRICE_OUT_PER_M` only for model IDs beginning `groq:` and selects the `FALLBACK_PRICE_*` variables for OpenRouter and Google IDs.
- `modelUsed`: provider and model ID, such as `openrouter:<model-id>` or `google:<model-id>`.
- `fallbackTriggered`: whether the fallback slot was used.
- `cacheHit`: currently always `false`.

### Stream error

An error yielded by the turn generator has this shape:

```json
{ "type": "error", "message": "Bhai could not complete the turn." }
```

If the route itself catches an exception while pulling the generator, it instead emits:

```json
{ "type": "error", "error": "Generation failed" }
```

## Action Card

The current schema is:

```ts
type ActionCard = {
  id: string;
  type: "SCHEDULE_REVISION" | "OPEN_PLUTO_NOTE" | "OPEN_KABIR_PACK" | "START_QUIZ" | "ASK_UZI_RULE";
  label: string;
  payload: Record<string, unknown>;
};
```

Current payload variants are:

```ts
{ type: "SCHEDULE_REVISION"; subject: string; title: string; dueDate: string; tasks?: Array<{ title: string; dueDate: string }> /* 1–7 entries when present */ }
{ type: "OPEN_PLUTO_NOTE"; artifactId: string }
{ type: "OPEN_KABIR_PACK"; artifactId: string }
{ type: "START_QUIZ"; subject: string; module: string }
{ type: "ASK_UZI_RULE"; topic: string }
```

When a user clicks a card, send the card object from the `action-cards` event unchanged:

```json
{
  "studentId": "rohan",
  "card": {
    "id": "d568e242-56a5-43fb-90e0-da5a1b6718e4",
    "type": "SCHEDULE_REVISION",
    "label": "Schedule: Review deadlocks",
    "payload": {
      "type": "SCHEDULE_REVISION",
      "subject": "Operating Systems",
      "title": "Review deadlocks",
      "dueDate": "2026-12-13T09:00:00.000Z",
      "tasks": [
        { "title": "Revise Deadlocks", "dueDate": "2026-12-12T09:00:00.000Z" },
        { "title": "Practice Deadlocks questions", "dueDate": "2026-12-13T09:00:00.000Z" }
      ]
    }
  }
}
```

POST that JSON to `/api/bhai/action`. Schedule cards with a `tasks` array add one `BHAI` plan task per entry. The first task uses the card ID as its task ID; later task IDs append their zero-based index (for example, `<card-id>:1`). Repeated clicks with the same card ID do not add duplicate tasks. For older schedule cards without `tasks`, the route adds one task from the card's `title` and `dueDate`.

## Personas

The seeded student IDs are `rohan`, `ananya`, and `aarav`.

## Run locally

Start the Next.js server:

```bash
npm run dev
```

With the server running at `http://localhost:3000`, in another terminal run:

```bash
npm run ask
```

The ask script sends Rohan's ATKT question to `/api/bhai` and prints tool steps, streamed answer text, cards, and trace in readable form.
