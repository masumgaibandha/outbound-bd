"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { ADMIN_NAV, activeNavHref } from "@/components/admin/nav-config";
import { cx } from "@/components/admin/ui/cx";

export { ADMIN_NAV, activeNavHref } from "@/components/admin/nav-config";

/**
 * The sidebar's link list, shared by the desktop sidebar and the mobile
 * "More" sheet. Paper and ink: the active item is ink on a hairline rule,
 * never terracotta (that is kept for the primary action and anything
 * overdue).
 */
export function AdminNav({ onNavigate }: { onNavigate?: () => void }) {
  const active = activeNavHref(usePathname());

  return (
    <nav aria-label="Admin" className="flex flex-col gap-5">
      {ADMIN_NAV.map((group) => (
        <div key={group.label ?? "top"}>
          {group.label ? (
            <p className="px-3 text-[0.65rem] font-semibold tracking-[0.18em] text-ink-muted uppercase">{group.label}</p>
          ) : null}
          <ul className={cx("flex flex-col", group.label && "mt-1.5")}>
            {group.items.map((item) => {
              const isActive = item.href === active;
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cx(
                      "relative flex h-9 items-center gap-3 px-3 text-sm transition-colors",
                      "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink",
                      isActive
                        ? "font-semibold text-ink before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:bg-ink"
                        : "text-ink-muted hover:text-ink",
                    )}
                  >
                    <Icon className="size-[1.05rem]" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
