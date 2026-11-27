"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useRef } from "react";
import type { Citation } from "./api/types";

function positiveInteger(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : undefined;
}

export function useCitaUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const doc = params.get("doc") || undefined;
  const openedHere = useRef(false);

  function show(query: URLSearchParams) {
    const url = pathname + "?" + query.toString();
    if (doc) {
      // La entrada anterior al nuevo visor debe llevar al chat incluso al cambiar de cita.
      window.history.replaceState(window.history.state, "", pathname);
    }
    openedHere.current = true;
    router.push(url);
  }

  function open(citation: Citation) {
    show(new URLSearchParams({ doc: citation.doc_id, page: String(citation.page), cita: String(citation.n) }));
  }
  function openDoc(docId: string) {
    show(new URLSearchParams({ doc: docId, page: "1" }));
  }
  function setPage(page: number) {
    const query = new URLSearchParams(params.toString());
    query.set("page", String(page));
    router.replace(pathname + "?" + query.toString());
  }
  function close() {
    if (openedHere.current) router.back();
    else router.replace(pathname);
  }

  return { doc, page: positiveInteger(params.get("page")), cita: positiveInteger(params.get("cita")), open, openDoc, setPage, close };
}
