"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/client/api";
import type { Paginated } from "@/lib/types";

interface ListState<T> {
  key: string;
  data: Paginated<T> | null;
  error: string | null;
}

/** Fetches a paginated list endpoint and refetches whenever the query params change. */
export function useApiList<T>(url: string, params: Record<string, string | number | null | undefined>) {
  const [version, setVersion] = useState(0);
  const [state, setState] = useState<ListState<T>>({ key: "", data: null, error: null });

  const query = new URLSearchParams(
    Object.entries(params)
      .filter(([, value]) => value !== null && value !== undefined && value !== "")
      .map(([key, value]) => [key, String(value)]),
  ).toString();
  const requestUrl = `${url}${url.includes("?") ? "&" : "?"}${query}`;
  const key = `${requestUrl}#${version}`;

  useEffect(() => {
    let cancelled = false;
    apiFetch<Paginated<T>>(requestUrl)
      .then((data) => !cancelled && setState({ key, data, error: null }))
      .catch((err) => !cancelled && setState((prev) => ({ key, data: prev.data, error: errorMessage(err) })));
    return () => {
      cancelled = true;
    };
  }, [requestUrl, key]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data: state.data, error: state.error, loading: state.key !== key, reload };
}
