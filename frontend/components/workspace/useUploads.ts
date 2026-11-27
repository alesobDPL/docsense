"use client";

import { useRef, useState } from "react";
import type { UploadItem } from "@/components/fuentes/tipos";
import { ApiError } from "@/lib/api/errores";
import { useIngest } from "@/lib/api/hooks";

export function useUploads(collection: string, maxFiles: number) {
  const { mutateAsync } = useIngest(collection);
  const [uploads, setUploads] = useState<(UploadItem & { id: number })[]>([]);
  const nextId = useRef(0);

  function update(id: number, change: Partial<UploadItem>) {
    setUploads((current) => current.map((item) => item.id === id ? { ...item, ...change } : item));
  }

  async function upload(files: File[]) {
    const items = files.map(({ name }) => ({
      id: nextId.current++, name, status: "subiendo" as const, pct: 0,
    }));
    if (files.length > maxFiles) {
      setUploads((current) => [...current, ...items.map((item) => ({
        ...item, status: "error" as const, errorCode: "too_many_files",
      }))]);
      return false;
    }
    setUploads((current) => [...current, ...items]);
    const results = await Promise.all(files.map(async (file, index) => {
      const { id } = items[index];
      try {
        await mutateAsync({
          files: [file],
          onProgress: (pct) => update(id, { pct, status: pct >= 100 ? "indexando" : "subiendo" }),
        });
        update(id, { pct: 100, status: "listo" });
        return true;
      } catch (error) {
        update(id, { status: "error", errorCode: error instanceof ApiError ? error.code : "imprevisto" });
        return false;
      }
    }));
    return results.every(Boolean);
  }
  const pending = uploads.filter(({ status }) => status === "subiendo" || status === "indexando").length;
  return { uploads, upload, pending };
}
