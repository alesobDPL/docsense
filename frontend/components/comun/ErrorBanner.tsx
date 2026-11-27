"use client";

import { CircleAlert } from "lucide-react";
import { textos } from "@/lib/textos";

type ErrorBannerProps = {
  message: string;
  onRetry?: () => void;
};

export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 rounded-card border border-danger bg-surface p-3">
      <CircleAlert aria-hidden="true" className="size-4 shrink-0 text-danger" />
      <p className="min-w-0 flex-1 break-words text-ink">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-11 min-w-11 rounded-control border border-muted px-3 font-medium hover:bg-side focus-visible:ring-2 focus-visible:ring-focus"
        >
          {textos.app.reintentar}
        </button>
      )}
    </div>
  );
}
