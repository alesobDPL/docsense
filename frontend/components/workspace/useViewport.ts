"use client";

import { useSyncExternalStore } from "react";

const desktop = "(min-width: 1280px)";
const tablet = "(min-width: 768px)";

function subscribe(listener: () => void) {
  const queries = [window.matchMedia(desktop), window.matchMedia(tablet)];
  for (const query of queries) query.addEventListener("change", listener);
  return () => {
    for (const query of queries) query.removeEventListener("change", listener);
  };
}

function getViewport() {
  if (window.matchMedia(desktop).matches) return "escritorio";
  return window.matchMedia(tablet).matches ? "tableta" : "movil";
}

export function useViewport() {
  return useSyncExternalStore(subscribe, getViewport, () => "escritorio" as const);
}
