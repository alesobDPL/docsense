"use client";

import { ChevronDown, Layers, Plus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { Collection } from "@/lib/api/types";
import { textos } from "@/lib/textos";

type CollectionSwitcherProps = {
  collections: Collection[];
  current: string | null;
  onSelect: (name: string) => void;
  onNew: () => void;
};

export function CollectionSwitcher({ collections, current, onSelect, onNew }: CollectionSwitcherProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={current ? `${textos.header.coleccion}: ${current}` : textos.header.coleccion}
        className="flex min-h-11 min-w-11 max-w-full items-center gap-2 rounded-control border border-line-strong px-2 text-ui font-medium text-ink-2 hover:bg-side focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      >
        <Layers aria-hidden="true" className="size-4 shrink-0" />
        <span className="truncate">{current ?? textos.header.coleccion}</span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup value={current ?? undefined}>
          {collections.map(({ name, docs }) => (
            <DropdownMenuRadioItem key={name} value={name} onSelect={() => onSelect(name)}>
              <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                <span className="break-all">{name}</span>
                <span className="font-mono text-xs tabular-nums text-muted">
                  {textos.fuentes.documentos(docs)}
                </span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {collections.length > 0 && <DropdownMenuSeparator />}
        <DropdownMenuItem onSelect={onNew}>
          <Plus aria-hidden="true" />
          {textos.header.nuevaColeccion}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
