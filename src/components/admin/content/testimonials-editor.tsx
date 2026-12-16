"use client";

import type { FormEvent } from "react";

import { saveTestimonialsAction } from "@/app/admin/(panel)/content/actions";
import {
  ContentEditorBar,
  ShownOnPaths,
  contentInputClass,
  useContentEditor,
} from "@/components/admin/content/content-editor";
import {
  MAX_CONTEXT_LENGTH,
  MAX_QUOTE_LENGTH,
  TESTIMONIAL_SOURCES,
  type TestimonialItem,
  type TestimonialsContent,
} from "@/lib/site-content/testimonials";

interface TestimonialsEditorProps {
  initialValues: TestimonialsContent;
  initialVersion: number;
  initiallyEdited: boolean;
  paths: readonly string[];
  /** Testimonial id -> where code features it (e.g. "Home"), so staff know before hiding one. */
  featuredOn: Record<string, readonly string[]>;
}

const smallButtonClass =
  "inline-flex h-7 items-center justify-center rounded-lg border border-hairline bg-surface px-2 text-xs font-medium text-ink transition-colors hover:bg-canvas-alt disabled:opacity-40";

/**
 * Editor for the testimonials block: edit each review's quote, context
 * line, source and verified 5-star flag, reorder with Up/Down, and hide
 * one without deleting it. Testimonials can't be added or deleted here:
 * each keeps the id code refers to. The whole list is sent as JSON with
 * the version it was based on.
 */
export function TestimonialsEditor({ initialValues, initialVersion, initiallyEdited, paths, featuredOn }: TestimonialsEditorProps) {
  const editor = useContentEditor({
    contentKey: "testimonials",
    initialValues,
    initialVersion,
    initiallyEdited,
    resetConfirmMessage:
      "Reset the testimonials to the built-in defaults? Saved edits, order and hidden flags will be deleted.",
  });
  const { values, setValues, fieldErrors } = editor;
  const items = values.items;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData();
    formData.set("version", String(editor.version));
    formData.set("content", JSON.stringify(values));
    editor.save(() => saveTestimonialsAction(formData));
  }

  function update(index: number, patch: Partial<TestimonialItem>) {
    setValues((current) => ({
      items: current.items.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }));
  }

  function move(index: number, offset: -1 | 1) {
    setValues((current) => {
      const next = [...current.items];
      const target = index + offset;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return { items: next };
    });
  }

  const visibleCount = items.filter((item) => !item.hidden).length;

  return (
    <div>
      <ContentEditorBar
        formId="testimonials-form"
        isPending={editor.isPending}
        edited={editor.edited}
        version={editor.version}
        result={editor.result}
        onReset={editor.reset}
      />

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_18rem]">
        <form id="testimonials-form" onSubmit={submit} noValidate>
          <p className="rounded-lg border border-accent-ink/15 bg-accent px-4 py-3 text-sm text-accent-ink">
            Quotes must be verbatim: copy them word for word from the Upwork or Fiverr review, typos included. Never
            reword, shorten or combine reviews. Tick &ldquo;Verified 5★&rdquo; only when the review screenshot shows
            five stars.
          </p>
          <p className="mt-3 text-xs text-ink-muted">
            {visibleCount} of {items.length} shown on the site, in this order.
          </p>

          <ol className="mt-3 space-y-4">
            {items.map((item, index) => {
              const prefix = `items.${index}`;
              const quoteError = fieldErrors[`${prefix}.quote`];
              const contextError = fieldErrors[`${prefix}.context`];
              const sourceError = fieldErrors[`${prefix}.source`];
              const featured = featuredOn[item.id] ?? [];
              return (
                <li
                  key={item.id}
                  aria-label={`Testimonial ${index + 1}`}
                  className={`rounded-lg border bg-surface p-4 ${item.hidden ? "border-dashed border-ink-muted/30 bg-canvas-alt" : "border-hairline"}`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-sans text-sm font-semibold text-ink">{index + 1}.</span>
                    <code className="text-xs text-ink-muted">{item.id}</code>
                    {featured.map((place) => (
                      <span key={place} className="rounded-full bg-action/10 px-2 py-0.5 text-xs font-medium text-action-hover">
                        Featured: {place}
                      </span>
                    ))}
                    {item.hidden ? (
                      <span className="rounded-full bg-canvas-alt px-2 py-0.5 text-xs font-medium text-ink-muted">Hidden</span>
                    ) : null}
                    <span className="ml-auto flex gap-1">
                      <button
                        type="button"
                        onClick={() => move(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move testimonial ${index + 1} up`}
                        className={smallButtonClass}
                      >
                        Up
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, 1)}
                        disabled={index === items.length - 1}
                        aria-label={`Move testimonial ${index + 1} down`}
                        className={smallButtonClass}
                      >
                        Down
                      </button>
                    </span>
                  </div>

                  <div className="mt-3 flex flex-col gap-1">
                    <label htmlFor={`${prefix}.quote`} className="text-xs font-semibold text-ink-muted">
                      Quote
                    </label>
                    <textarea
                      id={`${prefix}.quote`}
                      rows={4}
                      maxLength={MAX_QUOTE_LENGTH}
                      value={item.quote}
                      onChange={(event) => update(index, { quote: event.target.value })}
                      aria-invalid={quoteError ? true : undefined}
                      className={`${contentInputClass} ${quoteError ? "border-error" : ""}`}
                    />
                    {quoteError ? <span className="text-xs text-error">{quoteError}</span> : null}
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_10rem]">
                    <div className="flex flex-col gap-1">
                      <label htmlFor={`${prefix}.context`} className="text-xs font-semibold text-ink-muted">
                        Context (project or job title)
                      </label>
                      <input
                        id={`${prefix}.context`}
                        maxLength={MAX_CONTEXT_LENGTH}
                        value={item.context}
                        onChange={(event) => update(index, { context: event.target.value })}
                        aria-invalid={contextError ? true : undefined}
                        className={`${contentInputClass} ${contextError ? "border-error" : ""}`}
                      />
                      {contextError ? <span className="text-xs text-error">{contextError}</span> : null}
                    </div>
                    <div className="flex flex-col gap-1">
                      <label htmlFor={`${prefix}.source`} className="text-xs font-semibold text-ink-muted">
                        Source
                      </label>
                      <select
                        id={`${prefix}.source`}
                        value={item.source}
                        onChange={(event) =>
                          update(index, { source: event.target.value as TestimonialItem["source"] })
                        }
                        className={contentInputClass}
                      >
                        {TESTIMONIAL_SOURCES.map((source) => (
                          <option key={source} value={source}>
                            {source}
                          </option>
                        ))}
                      </select>
                      {sourceError ? <span className="text-xs text-error">{sourceError}</span> : null}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-muted">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={item.verifiedFiveStar}
                        onChange={(event) => update(index, { verifiedFiveStar: event.target.checked })}
                      />
                      Verified 5★ (the screenshot shows five stars)
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={item.hidden}
                        onChange={(event) => update(index, { hidden: event.target.checked })}
                      />
                      Hide from the site
                    </label>
                  </div>
                </li>
              );
            })}
          </ol>
        </form>

        <aside className="space-y-4">
          <ShownOnPaths paths={paths} />
          <p className="text-xs text-ink-muted">
            Featured testimonials are picked in code. Hiding one removes it from those sections too, which then show
            one fewer card.
          </p>
        </aside>
      </div>
    </div>
  );
}
