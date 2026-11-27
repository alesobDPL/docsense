import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
};

export function EmptyState({ icon: Icon, title, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
      <Icon aria-hidden="true" className="size-6 text-ink-2" />
      <h2 className="text-title font-semibold">{title}</h2>
      <p className="text-ink-2">{body}</p>
      {action}
    </div>
  );
}
