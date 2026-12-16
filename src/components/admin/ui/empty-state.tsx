import type { ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";
import { InboxIcon } from "@/components/admin/ui/icons";

/**
 * What a list or a dashboard block shows when it has nothing: one icon,
 * one line in Playfair, and the next step if there is one. `description`
 * is an optional quieter second line, for lists that need to say why.
 */
export function EmptyState({
  title,
  description,
  action,
  icon,
  compact = false,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cx("flex flex-col items-center text-center", compact ? "px-4 py-7" : "px-6 py-14")}>
      <span className="text-ink-muted">{icon ?? <InboxIcon className="size-6" />}</span>
      <p className={cx("mt-3 font-heading text-ink", compact ? "text-lg" : "text-xl")}>{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
