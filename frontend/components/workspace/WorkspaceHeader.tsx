"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Toast, ToastClose, ToastDescription } from "@/components/comun/Toast";
import { AppHeader } from "@/components/estructura/AppHeader";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { Collection } from "@/lib/api/types";
import { normalizarNombreColeccion, validarNombreColeccion } from "@/lib/coleccion";
import { textos } from "@/lib/textos";

export function WorkspaceHeader({ collections, current, demo, activeTab = "chat" }: {
  collections: Collection[]; current: string | null; demo: boolean; activeTab?: "chat" | "analisis";
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState(false);
  const [toast, setToast] = useState(false);
  const [name, setName] = useState("");
  const nameError = validarNombreColeccion(name);
  const errorId = useId();
  function navigate(collection: string) {
    router.push("/c/" + encodeURIComponent(collection));
  }

  return (
    <>
      <AppHeader
        collections={collections} current={current} demo={demo} activeTab={activeTab}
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
            if (nameError) return;
            setDialog(false);
            navigate(normalizarNombreColeccion(name));
          }}>
            <label className="grid gap-1 text-ui">
              {textos.header.nombreColeccion}
              <input value={name} onChange={(event) => setName(event.target.value)}
                aria-invalid={nameError !== null} aria-describedby={nameError ? errorId : undefined}
                className="min-h-11 min-w-0 rounded-control border border-muted bg-surface px-3 text-ink focus-visible:ring-2 focus-visible:ring-focus" />
            </label>
            {nameError && <p id={errorId} className="text-ui text-danger">{textos.header.nombreInvalido[nameError]}</p>}
            <button type="submit" disabled={nameError !== null}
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
