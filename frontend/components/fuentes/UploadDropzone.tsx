"use client";

import { Upload } from "lucide-react";
import { useId, type DragEvent } from "react";
import { textos } from "@/lib/textos";

export const MAX_UPLOAD_FILES = 5;

type UploadDropzoneProps = {
  disabled: boolean;
  maxFiles: number;
  onFiles: (files: File[]) => void;
  onReject: (code: "not_pdf" | "too_many_files") => void;
};

export function UploadDropzone({ disabled, maxFiles, onFiles, onReject }: UploadDropzoneProps) {
  const labelId = useId();
  const descriptionId = useId();

  function submitFiles(files: File[]) {
    if (disabled || files.length === 0) return;

    if (files.some((file) => file.type !== "application/pdf" && !/\.pdf$/i.test(file.name))) {
      onReject("not_pdf");
      return;
    }
    if (files.length > maxFiles) {
      onReject("too_many_files");
      return;
    }
    onFiles(files);
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    if (!disabled) submitFiles(Array.from(event.dataTransfer.files));
  }

  return (
    <label
      className={`relative flex min-h-11 min-w-11 flex-col items-center gap-1 rounded-panel border border-dashed border-line-strong p-3 text-center focus-within:ring-2 focus-within:ring-focus ${disabled ? "cursor-not-allowed" : "cursor-pointer hover:bg-surface"}`}
      onDragOver={(event) => event.preventDefault()}
      onDrop={handleDrop}
    >
      <input
        type="file"
        multiple
        accept="application/pdf,.pdf"
        disabled={disabled}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        className="sr-only"
        onChange={(event) => {
          const input = event.currentTarget;
          const files = Array.from(input.files ?? []);
          input.value = "";
          submitFiles(files);
        }}
      />
      <Upload aria-hidden="true" className="size-4 text-ink-2" />
      <span id={labelId} className="text-ui font-medium text-ink-2">{textos.subida.elegir}</span>
      <span id={descriptionId} className="text-xs text-ink-2">
        <span className="block">{textos.subida.arrastrar}</span>
        <span className="block">{textos.subida.limite(maxFiles)}</span>
      </span>
    </label>
  );
}
