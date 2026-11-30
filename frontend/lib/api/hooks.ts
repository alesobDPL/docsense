"use client";

import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { chat, getAnalytics, getCollections, getConfig, getDocs, ingest, mensajeDeError } from "./client";
import { ApiError } from "./errores";
import type { ChatMessage, ChatRequest } from "./types";

export function useConfig() {
  return useQuery({ queryKey: ["config"], queryFn: getConfig });
}

export function useCollections() {
  return useQuery({ queryKey: ["collections"], queryFn: getCollections });
}

export function useDocs(c: string | null) {
  return useQuery({ queryKey: ["docs", c], queryFn: c ? () => getDocs(c) : skipToken });
}

export function useAnalytics(collection: string | null) {
  return useQuery({
    queryKey: ["analytics", collection],
    queryFn: collection === null ? skipToken : () => getAnalytics(collection),
    staleTime: Infinity,
    retry: (failureCount, error) =>
      failureCount < 1 && !(error instanceof ApiError && error.status > 0),
  });
}

export function useRecalcular(collection: string) {
  const queryClient = useQueryClient();
  const key = ["analytics", collection];
  return useMutation({
    mutationKey: key,
    mutationFn: () => getAnalytics(collection, true),
    onSuccess: (analysis) => { queryClient.setQueryData(key, analysis); },
  });
}

export function useIngest(c: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ files, onProgress }: { files: File[]; onProgress?: (pct: number) => void }) =>
      ingest(c, files, onProgress),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["docs", c] }),
        queryClient.invalidateQueries({ queryKey: ["analytics", c] }),
        queryClient.invalidateQueries({ queryKey: ["collections"] }),
      ]);
    },
  });
}

export function useChat(c: string) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState<ApiError | null>(null);
  const lastRequest = useRef<ChatRequest | null>(null);
  const messageId = useRef(0);
  const latestAttempt = useRef(0);

  async function ask(request: ChatRequest) {
    const attempt = ++latestAttempt.current;
    setError(null);
    setPendingCount((count) => count + 1);
    try {
      const response = await chat(request);
      const message: ChatMessage = {
        id: String(++messageId.current),
        role: "assistant",
        text: response.answer,
        response,
      };
      setMessages((current) => [...current, message]);
    } catch (failure) {
      if (attempt === latestAttempt.current) {
        setError(failure instanceof ApiError ? failure : new ApiError(0, "network", mensajeDeError("network")));
      }
    } finally {
      setPendingCount((count) => count - 1);
    }
  }

  async function send(q: string, suggestionId?: string) {
    const request: ChatRequest = { question: q, collection: c, suggestion_id: suggestionId };
    lastRequest.current = request;
    const message: ChatMessage = { id: String(++messageId.current), role: "user", text: q };
    setMessages((current) => [...current, message]);
    await ask(request);
  }

  async function retry() {
    if (lastRequest.current) await ask(lastRequest.current);
  }

  return { messages, send, retry, pending: pendingCount > 0, error };
}
