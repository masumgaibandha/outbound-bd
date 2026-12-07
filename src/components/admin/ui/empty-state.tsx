import type { ReactNode } from "react";

import { cx } from "@/components/admin/ui/cx";
import { InboxIcon } from "@/components/admin/ui/icons";

/** What a list shows when it has nothing: an icon, one plain sentence, and the next step if there is one. */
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
    <div className={cx("flex flex-col items-center text-center", compact ? "px-4 py-8" : "px-6 py-14")}>
      <span className="flex size-11 items-center justify-center rounded-full bg-canvas-alt text-ink-muted">
        {icon ?? <InboxIcon />}
      </span>
      <p className="mt-3 text-sm font-semibold text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-sm text-sm text-ink-muted">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
