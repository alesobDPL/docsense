"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Toast, ToastClose, ToastDescription } from "@/components/comun/Toast";
import { AppHeader } from "@/components/estructura/AppHeader";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { Collection } from "@/lib/api/types";
import { textos } from "@/lib/textos";

export function WorkspaceHeader({ collections, current, demo }: {
  collections: Collection[]; current: string | null; demo: boolean;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState(false);
  const [toast, setToast] = useState(false);
  const [name, setName] = useState("");
  function navigate(collection: string) {
    router.push("/c/" + encodeURIComponent(collection));
  }

  return (
    <>
      <AppHeader
        collections={collections} current={current} demo={demo} activeTab="chat"
        onSelectCollection={navigate} onNewCollection={() => {
          if (demo) setToast(true);
          else {
            setName("");
            setDialog(true);
          }
        }}
      />
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>{textos.header.nuevaColeccion}</DialogTitle>
          <form className="grid gap-4" onSubmit={(event) => {
            event.preventDefault();
            if (!name.trim()) return;
            setDialog(false);
            navigate(name.trim());
          }}>
            <label className="grid gap-1 text-ui">
              {textos.header.nombreColeccion}
              <input value={name} onChange={(event) => setName(event.target.value)}
                className="min-h-11 min-w-0 rounded-control border border-muted bg-surface px-3 text-ink focus-visible:ring-2 focus-visible:ring-focus" />
            </label>
            <button type="submit" disabled={!name.trim()}
              className="min-h-11 min-w-11 rounded-control bg-ink px-3 text-bg focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-60">
              {textos.header.crearColeccion}
            </button>
          </form>
        </DialogContent>
      </Dialog>
      {toast && (
        <Toast open={toast} onOpenChange={setToast}>
          <ToastDescription>{textos.errores.demo_read_only}</ToastDescription>
          <ToastClose />
        </Toast>
      )}
    </>
  );
}
