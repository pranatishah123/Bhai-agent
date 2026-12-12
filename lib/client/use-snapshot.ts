"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchSnapshot } from "./api";
import type { Snapshot } from "./types";

interface SnapshotState {
  studentId: string;
  snapshot?: Snapshot;
  error?: string;
}

export interface UseSnapshotResult {
  snapshot: Snapshot | undefined;
  loading: boolean;
  error: string | undefined;
  /** Re-fetches in the background without a loading flash. */
  refresh: () => void;
}

export function useSnapshot(studentId: string): UseSnapshotResult {
  const [state, setState] = useState<SnapshotState | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetchSnapshot(studentId)
      .then((snapshot) => {
        if (!cancelled) setState({ studentId, snapshot });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setState({
            studentId,
            error: err instanceof Error ? err.message : "Could not load student data.",
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, version]);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const current = state?.studentId === studentId ? state : null;

  return {
    snapshot: current?.snapshot,
    loading: current === null,
    error: current?.error,
    refresh,
  };
}