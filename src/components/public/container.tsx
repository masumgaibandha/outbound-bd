import { cn } from "tailwind-variants";
import type { ReactNode } from "react";

type ContainerProps = {
  children: ReactNode;
  className?: string;
  /**
   * Replaces the default horizontal gutter `px-6 md:px-10`. Use this instead
   * of `px-*`/`pl-*`/`pr-*` in `className`: `cn` does not merge conflicting
   * Tailwind classes, so they would resolve by stylesheet order, which
   * differs between dev and production.
   */
  paddingClassName?: string;
};

export function Container({
  children,
  className,
  paddingClassName = "px-6 md:px-10",
}: ContainerProps) {
  return (
    <div className={cn("mx-auto w-full max-w-6xl", paddingClassName, className)}>
      {children}
    </div>
  );
}
