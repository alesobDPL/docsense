"use client";

import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { textos } from "@/lib/textos";

export function MobileTabs({ chat, viewer, sources, sourcesOpen, onShowSources, onClose }: {
  chat: ReactNode; viewer: ReactNode; sources: ReactNode; sourcesOpen: boolean;
  onShowSources: () => void; onClose: () => void;
}) {
  return (
    <Tabs className="flex min-h-0 flex-1 flex-col" value={viewer || sourcesOpen ? "source" : "chat"}
      onValueChange={(tab) => {
        if (tab === "source") onShowSources();
        else onClose();
      }}>
      <div className="flex flex-wrap items-center justify-between gap-1 border-b border-line px-2">
        <TabsList>
          <TabsTrigger value="chat">{textos.workspace.chat}</TabsTrigger>
          <TabsTrigger value="source">{textos.workspace.fuente}</TabsTrigger>
        </TabsList>
        {sources}
      </div>
      <TabsContent forceMount value="chat" className="m-0 flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
        hidden={Boolean(viewer) || sourcesOpen}>
        {chat}
      </TabsContent>
      <TabsContent value="source" className="m-0 min-h-0 min-w-0 flex-1 data-[state=active]:grid">
        {viewer}
      </TabsContent>
    </Tabs>
  );
}
