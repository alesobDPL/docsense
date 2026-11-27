"use client";

import { ArrowUp } from "lucide-react";
import { useState } from "react";
import { textos } from "@/lib/textos";

type ComposerProps = {
  disabled: boolean;
  onSend: (text: string) => void;
};

export function Composer({ disabled, onSend }: ComposerProps) {
  const [draft, setDraft] = useState("");

  function send() {
    const text = draft.trim();
    if (disabled || !text) return;
    onSend(text);
    setDraft("");
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      className="px-4 pb-4 pt-3 md:px-5"
    >
      <div className="flex items-end gap-2 rounded-panel border border-muted bg-surface p-2">
        <textarea
          aria-label={textos.chat.pregunta}
          placeholder={textos.chat.pregunta}
          disabled={disabled}
          rows={1}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              send();
            }
          }}
          className="min-h-11 min-w-11 flex-1 resize-y rounded-control bg-surface px-3 py-3 text-[1rem] leading-[1.4] text-ink placeholder:text-muted focus-visible:ring-2 focus-visible:ring-focus md:text-ui"
        />
        <button
          type="submit"
          aria-label={textos.chat.enviar}
          disabled={disabled || !draft.trim()}
          className="grid min-h-11 min-w-11 shrink-0 place-items-center rounded-card bg-ink text-bg focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60"
        >
          <ArrowUp aria-hidden="true" className="size-4" />
        </button>
      </div>
    </form>
  );
}
