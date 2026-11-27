"use client";

import { ChartNoAxesColumn, FileText, MessageSquare } from "lucide-react";
import Link from "next/link";
import type { Collection } from "@/lib/api/types";
import { textos } from "@/lib/textos";
import { CollectionSwitcher } from "./CollectionSwitcher";
import { DemoBadge } from "./DemoBadge";
import { ThemeToggle } from "./ThemeToggle";

type AppHeaderProps = {
  collections: Collection[];
  current: string | null;
  demo: boolean;
  activeTab: "chat" | "analisis";
  onSelectCollection: (name: string) => void;
  onNewCollection: () => void;
};

const tabs = [
  { id: "chat", label: textos.header.chat, suffix: "", icon: MessageSquare },
  { id: "analisis", label: textos.header.analisis, suffix: "/analisis", icon: ChartNoAxesColumn },
] as const;

export function AppHeader({
  collections, current, demo, activeTab, onSelectCollection, onNewCollection,
}: AppHeaderProps) {
  const collectionPath = current === null ? null : `/c/${encodeURIComponent(current)}`;

  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line bg-surface px-4 text-ink">
      <div className="flex items-center gap-2 text-ui font-semibold">
        <span className="grid size-6 place-items-center rounded-control bg-ink text-surface">
          <FileText aria-hidden="true" className="size-4" />
        </span>
        {textos.app.nombre}
      </div>
      <div className="min-w-0 max-w-full">
        <CollectionSwitcher
          collections={collections}
          current={current}
          onSelect={onSelectCollection}
          onNew={onNewCollection}
        />
      </div>
      <nav className="flex flex-wrap items-center">
        {tabs.map(({ id, label, suffix, icon: Icon }) => {
          const content = <><Icon aria-hidden="true" className="size-4" />{label}</>;
          const classes = "flex min-h-11 min-w-11 items-center gap-2 border-b-2 px-2 text-ui font-medium";
          const isActive = activeTab === id;

          return collectionPath === null ? (
            <span key={id} className={`${classes} border-surface text-muted`}>{content}</span>
          ) : (
            <Link
              key={id}
              href={collectionPath + suffix}
              aria-current={isActive ? "page" : undefined}
              className={`${classes} ${isActive ? "border-ink text-ink" : "border-surface text-ink-2"} hover:bg-side focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus`}
            >
              {content}
            </Link>
          );
        })}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        {demo && <DemoBadge />}
        <ThemeToggle />
      </div>
    </header>
  );
}
