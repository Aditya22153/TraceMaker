"use client";

import { useCallback, useEffect, useState } from "react";
import { api, MasterDoc } from "./api";

export function useDocuments() {
  const [docs, setDocs] = useState<MasterDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const list = await api.documents();
      setDocs(list);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load documents");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { docs, loading, error, reload };
}
