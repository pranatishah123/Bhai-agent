import type {
  ActionCard,
  ActionResponse,
  HistoryEntry,
  Snapshot,
  StreamEvent,
  StudentSummary,
} from "./types";

async function readError(res: Response): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (data && typeof data === "object" && "error" in data) {
      const msg = (data as { error: unknown }).error;
      if (typeof msg === "string") return msg;
    }
  } catch {
    // ignore body parse errors
  }
  return `Request failed (${res.status})`;
}

export async function fetchStudents(): Promise<StudentSummary[]> {
  const res = await fetch("/api/students", { cache: "no-store" });
  if (!res.ok) throw new Error(await readError(res));
  const data = (await res.json()) as { students: StudentSummary[] };
  return data.students;
}

export async function fetchSnapshot(studentId: string): Promise<Snapshot> {
  const res = await fetch(`/api/students/${encodeURIComponent(studentId)}`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as Snapshot;
}

export async function applyCard(
  studentId: string,
  card: ActionCard,
): Promise<ActionResponse> {
  const res = await fetch("/api/bhai/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ studentId, card }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return (await res.json()) as ActionResponse;
}

export async function resetData(): Promise<StudentSummary[]> {
  const res = await fetch("/api/reset", { method: "POST" });
  if (!res.ok) throw new Error(await readError(res));
  const data = (await res.json()) as { students: StudentSummary[] };
  return data.students;
}

function isStreamEvent(value: unknown): value is StreamEvent {
  if (!value || typeof value !== "object" || !("type" in value)) return false;
  const type = (value as { type: unknown }).type;
  return (
    type === "tool-step" ||
    type === "text" ||
    type === "action-cards" ||
    type === "trace" ||
    type === "error"
  );
}

export interface BhaiRequest {
  studentId: string;
  message: string;
  history: HistoryEntry[];
  simulateFailure?: boolean;
}

/** Reads the NDJSON stream from POST /api/bhai and calls onEvent per line. */
export async function streamBhai(
  input: BhaiRequest,
  onEvent: (event: StreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch("/api/bhai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });

  if (!res.ok || !res.body) throw new Error(await readError(res));

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const emit = (line: string) => {
    try {
      const parsed: unknown = JSON.parse(line);
      if (isStreamEvent(parsed)) onEvent(parsed);
    } catch {
      // skip malformed line
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let newline = buffer.indexOf("\n");
    while (newline >= 0) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      if (line) emit(line);
      newline = buffer.indexOf("\n");
    }
  }

  const tail = buffer.trim();
  if (tail) emit(tail);
}