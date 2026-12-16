import type { ReactNode } from "react";

import { ClickableRows } from "@/components/admin/ui/clickable-rows";
import { cx } from "@/components/admin/ui/cx";
import { checkboxClass } from "@/components/admin/ui/form";
import { SelectAllCheckbox } from "@/components/admin/ui/select-all";

/**
 * The one table every `/admin` list uses. A server component: rows render
 * once, as a real `<table>` from `md` up and as stacked cards below it.
 * Desktop rows are about 44px tall on hairline rules; a `numeric` column is
 * right-aligned in tabular figures.
 *
 * Mobile cards are the same DOM restyled with CSS, never a second copy, so
 * every value appears exactly once in the page (screen readers and tests
 * see one table). Each cell's mobile label comes from a `data-label`
 * attribute drawn with `::before`, so the label text isn't in the DOM.
 *
 * `rowHref` makes a whole row open its record on click (`ClickableRows`);
 * the primary cell should still hold a link to the same URL, for keyboards.
 * `selection` adds a checkbox per row (and a select-all in the header),
 * tied by the `form` attribute to a bulk-action form elsewhere on the page.
 */
export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Label shown beside the value on mobile. Defaults to `header` when it is a string; `false` hides it. */
  mobileLabel?: string | false;
  /** The column that heads each mobile card (shown full width, no label). */
  primary?: boolean;
  /** Extra classes for both `<th>` and `<td>` (e.g. `text-right`, a width). */
  className?: string;
  /** Hide this column below `md` (secondary detail). */
  hideOnMobile?: boolean;
  /** A number or amount: right-aligned, tabular figures. */
  numeric?: boolean;
}

export interface DataTableSelection<T> {
  /** The id of the bulk-action form the row checkboxes belong to. */
  formId: string;
  /** The checkboxes' field name; each submits `rowKey(row)`. Default `ids`. */
  name?: string;
  /** What a row's checkbox selects, for its accessible name ("Select Jane Doe"). */
  label: (row: T) => string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  empty,
  minWidthClass = "md:min-w-[720px]",
  rowHref,
  selection,
}: {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Screen-reader caption. */
  caption?: string;
  /** Shown instead of the table when `rows` is empty. */
  empty?: ReactNode;
  /** Desktop minimum width, so wide tables scroll instead of squashing. A literal class such as `md:min-w-[900px]`, so Tailwind sees it. */
  minWidthClass?: string;
  /** The page a row opens when clicked anywhere outside its own links and controls. */
  rowHref?: (row: T) => string;
  selection?: DataTableSelection<T>;
}) {
  if (rows.length === 0 && empty) return <>{empty}</>;
  const selectionName = selection?.name ?? "ids";

  const table = (
    <table className={cx("block w-full text-left text-sm md:table", minWidthClass)}>
      {caption ? <caption className="sr-only">{caption}</caption> : null}
      <thead className="hidden border-b border-hairline md:table-header-group">
        <tr>
          {selection ? (
            <th scope="col" className="h-10 w-10 pl-5">
              <SelectAllCheckbox formId={selection.formId} name={selectionName} label="Select every row on this page" />
            </th>
          ) : null}
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={cx(
                "h-10 px-4 text-[0.65rem] font-semibold tracking-[0.16em] whitespace-nowrap text-ink-muted uppercase first:pl-5 last:pr-5",
                column.numeric && "text-right",
                column.className,
              )}
            >
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="block divide-y divide-hairline md:table-row-group">
        {rows.map((row) => {
          const href = rowHref?.(row);
          return (
            <tr
              key={rowKey(row)}
              data-href={href}
              className={cx(
                "block px-4 py-3 transition-colors hover:bg-canvas md:table-row md:px-0 md:py-0",
                href && "cursor-pointer",
                "has-[input:checked]:bg-canvas-alt",
              )}
            >
              {selection ? (
                <td className="float-right ml-3 pt-0.5 md:float-none md:ml-0 md:table-cell md:h-11 md:w-10 md:py-2 md:pl-5 md:align-middle">
                  <input
                    type="checkbox"
                    form={selection.formId}
                    name={selectionName}
                    value={rowKey(row)}
                    aria-label={`Select ${selection.label(row)}`}
                    className={cx(checkboxClass, "block")}
                  />
                </td>
              ) : null}
              {columns.map((column) => {
                const label =
                  column.mobileLabel === false
                    ? undefined
                    : (column.mobileLabel ?? (typeof column.header === "string" ? column.header : undefined));
                return (
                  <td
                    key={column.key}
                    data-label={column.primary ? undefined : label}
                    className={cx(
                      "align-middle md:table-cell md:h-11 md:px-4 md:py-2 md:last:pr-5",
                      !selection && "md:first:pl-5",
                      column.hideOnMobile
                        ? "hidden"
                        : column.primary
                          ? "block pb-1.5 md:pb-3"
                          : "flex min-w-0 items-baseline justify-between gap-4 py-1 text-right max-md:[overflow-wrap:anywhere] md:text-left " +
                            "before:shrink-0 before:text-xs before:font-medium before:text-ink-muted before:content-[attr(data-label)] md:before:content-none",
                      column.numeric && "tabular-nums md:text-right",
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );

  return rowHref ? (
    <ClickableRows className="md:overflow-x-auto">{table}</ClickableRows>
  ) : (
    <div className="md:overflow-x-auto">{table}</div>
  );
}
