"use client";

import { useEffect, useRef } from "react";

import { checkboxClass } from "@/components/admin/ui/form";

/** Every row checkbox of a table's selection: `input[form=formId][name=name]`. */
export function selectionBoxes(formId: string, name: string): HTMLInputElement[] {
  return Array.from(document.querySelectorAll<HTMLInputElement>(`input[type="checkbox"][name="${name}"]`)).filter(
    (box) => box.getAttribute("form") === formId,
  );
}

/**
 * The header checkbox of a selectable `DataTable`: checks or clears every
 * row on the page, and shows "some" (indeterminate) when only part of the
 * page is selected. It fires a `change` event so a bulk bar listening on
 * the document counts the new selection.
 */
export function SelectAllCheckbox({ formId, name, label }: { formId: string; name: string; label: string }) {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function sync() {
      const box = ref.current;
      if (!box) return;
      const boxes = selectionBoxes(formId, name);
      const checked = boxes.filter((item) => item.checked).length;
      box.checked = boxes.length > 0 && checked === boxes.length;
      box.indeterminate = checked > 0 && checked < boxes.length;
    }
    sync();
    document.addEventListener("change", sync);
    return () => document.removeEventListener("change", sync);
  }, [formId, name]);

  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      className={checkboxClass}
      onChange={(event) => {
        const checked = event.currentTarget.checked;
        for (const box of selectionBoxes(formId, name)) box.checked = checked;
      }}
    />
  );
}
