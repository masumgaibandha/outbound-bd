"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import Link from "next/link";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";

import { isSessionExpiredMessage, openSignInDialog } from "@/components/admin/auth/session-expired-notice";
import { moveLeadAction } from "@/app/admin/(panel)/leads/actions";
import { FollowUpDate, STAGE_DOT_CLASSES } from "@/components/admin/leads/stage-badge";
import { cx } from "@/components/admin/ui/cx";
import { CHANNEL_LABELS, STATUS_LABELS, STATUS_VALUES, isClosedStatus } from "@/lib/agency-admin/labels";
import type { BoardLead } from "@/lib/agency-admin/leads-repository";
import type { InquiryStatus } from "@/lib/models/inquiry";

/**
 * The pipeline board: one column per stage from `md` up. A lead moves by
 * dragging its grip (mouse, or keyboard: Space to lift, Left/Right arrows
 * to change column, Space to drop) or with its "Move to…" menu. Below
 * `md` the same columns stack into a stage list, full width with no
 * sideways scrolling, and a lead moves with its "Move to…" menu only (the
 * grip is hidden there). Moves show immediately and roll back with a
 * message if the server refuses.
 */
type Move = { id: string; status: InquiryStatus };

const stageName = (id: unknown) => STATUS_LABELS[id as InquiryStatus] ?? String(id);

// Prefer the column under the pointer; fall back to overlap for keyboard and touch.
const collisionDetection: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length > 0 ? hits : rectIntersection(args);
};

// Arrow keys jump a lifted card a whole column at a time (the default nudges 25px).
const columnKeyboardCoordinates: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
  const step = event.code === "ArrowRight" ? 1 : event.code === "ArrowLeft" ? -1 : 0;
  if (step === 0) return undefined;
  event.preventDefault();

  // Read the column from where the card is now, not from `over`, which lags a
  // render behind when arrows are pressed quickly.
  const { collisionRect, droppableRects } = context;
  if (!collisionRect) return currentCoordinates;
  const centerX = collisionRect.left + collisionRect.width / 2;
  const fromPosition = STATUS_VALUES.findIndex((status) => {
    const column = droppableRects.get(status);
    return column !== undefined && centerX >= column.left && centerX <= column.left + column.width;
  });
  const index =
    fromPosition >= 0 ? fromPosition : STATUS_VALUES.indexOf(context.active?.data.current?.status as InquiryStatus);
  const target = STATUS_VALUES[index + step];
  const rect = index >= 0 && target ? droppableRects.get(target) : undefined;
  if (!rect) return currentCoordinates;

  return {
    x: rect.left + Math.max(0, (rect.width - collisionRect.width) / 2),
    y: Math.max(currentCoordinates.y, rect.top + 8),
  };
};

export function LeadBoard({ leads }: { leads: BoardLead[] }) {
  const [optimisticLeads, applyMove] = useOptimistic(leads, (state: BoardLead[], move: Move) =>
    state.map((lead) => (lead.id === move.id ? { ...lead, status: move.status } : lead)),
  );
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnKeyboardCoordinates }),
  );

  const nameOf = (id: unknown) => optimisticLeads.find((lead) => lead.id === id)?.name ?? "Lead";

  function move(id: string, status: InquiryStatus) {
    const lead = optimisticLeads.find((entry) => entry.id === id);
    if (!lead || lead.status === status) return;
    setError(null);
    startTransition(async () => {
      applyMove({ id, status });
      const result = await moveLeadAction(id, status);
      // A failed move needs no undo here: the optimistic state falls back to
      // the server's leads when this transition ends.
      if (!result.ok) {
        setError(`Couldn't move ${lead.name}: ${result.message}`);
        if (isSessionExpiredMessage(result.message)) openSignInDialog();
      }
    });
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function onDragEnd(event: DragEndEvent) {
    setActiveId(null);
    if (event.over) move(String(event.active.id), event.over.id as InquiryStatus);
  }

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${nameOf(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nameOf(active.id)} is over ${stageName(over.id)}.` : `${nameOf(active.id)} is not over a stage.`,
    onDragEnd: ({ active, over }) =>
      over ? `${nameOf(active.id)} moved to ${stageName(over.id)}.` : `${nameOf(active.id)} was dropped back where it was.`,
    onDragCancel: ({ active }) => `Moving ${nameOf(active.id)} was cancelled.`,
  };

  const activeLead = activeId ? optimisticLeads.find((lead) => lead.id === activeId) : undefined;

  return (
    <div>
      {error ? (
        <p role="alert" className="mb-3 rounded-lg border border-error/25 bg-error/5 px-4 py-2.5 text-sm text-error">
          {error}
        </p>
      ) : null}

      <DndContext
        id="lead-board"
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              "To move a lead, press Space to pick it up, use the left and right arrow keys to choose a stage, then press Space again to drop it, or Escape to cancel. Each card also has a Move to menu.",
          },
        }}
      >
        <div className="flex flex-col gap-3 pb-4 md:-mx-6 md:snap-x md:snap-mandatory md:flex-row md:overflow-x-auto md:px-6 lg:-mx-10 lg:px-10">
          {STATUS_VALUES.map((status) => (
            <BoardColumn
              key={status}
              status={status}
              leads={optimisticLeads.filter((lead) => lead.status === status)}
              activeId={activeId}
              onMove={move}
            />
          ))}
        </div>

        <DragOverlay dropAnimation={null}>
          {activeLead ? <CardBody lead={activeLead} overlay /> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}

function BoardColumn({
  status,
  leads,
  activeId,
  onMove,
}: {
  status: InquiryStatus;
  leads: BoardLead[];
  activeId: string | null;
  onMove: (id: string, status: InquiryStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <section
      ref={setNodeRef}
      aria-label={`${STATUS_LABELS[status]}: ${leads.length} ${leads.length === 1 ? "lead" : "leads"}`}
      className={cx(
        "flex w-full flex-col rounded-xl border bg-canvas-alt/60 transition-colors md:w-[17rem] md:shrink-0 md:snap-start",
        isOver ? "border-action/50 bg-action/5 ring-2 ring-action/15" : "border-hairline",
      )}
    >
      <header className="flex items-center justify-between gap-2 px-3.5 pt-3 pb-2">
        <h2 className="flex items-center gap-2 font-sans text-sm font-semibold text-ink">
          <span className={cx("size-2 rounded-full", STAGE_DOT_CLASSES[status])} aria-hidden="true" />
          {STATUS_LABELS[status]}
        </h2>
        <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-ink-muted tabular-nums">
          {leads.length}
        </span>
      </header>
      <ul className="flex flex-1 flex-col gap-2 px-2 pb-2 md:min-h-28">
        {leads.length === 0 ? (
          <li className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-hairline px-3 py-2 text-center text-xs text-ink-muted md:py-6">
            <span className="md:hidden">No leads in this stage</span>
            <span className="hidden md:inline">Drop a lead here</span>
          </li>
        ) : (
          leads.map((lead) => (
            <BoardCard key={lead.id} lead={lead} dimmed={lead.id === activeId} onMove={onMove} />
          ))
        )}
      </ul>
    </section>
  );
}

function BoardCard({
  lead,
  dimmed,
  onMove,
}: {
  lead: BoardLead;
  dimmed: boolean;
  onMove: (id: string, status: InquiryStatus) => void;
}) {
  const { setNodeRef, attributes, listeners } = useDraggable({ id: lead.id, data: { status: lead.status } });

  return (
    <li ref={setNodeRef} className={cx("transition-opacity", dimmed && "opacity-40")}>
      <CardBody
        lead={lead}
        handle={
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag ${lead.name}`}
            className="-mt-1 -mr-1.5 hidden size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-ink-muted hover:bg-canvas-alt hover:text-ink focus-visible:outline-2 focus-visible:outline-action active:cursor-grabbing md:flex"
          >
            <GripIcon />
          </button>
        }
        menu={
          <select
            aria-label={`Move ${lead.name} to`}
            value=""
            onChange={(event) => onMove(lead.id, event.target.value as InquiryStatus)}
            className="h-9 rounded-md border border-hairline bg-surface px-2 text-sm text-ink hover:border-ink-muted/40 focus:border-action focus:outline-none focus-visible:ring-2 focus-visible:ring-action/30 md:h-7 md:px-1.5 md:text-xs md:text-ink-muted"
          >
            <option value="" disabled>
              Move to…
            </option>
            {STATUS_VALUES.filter((status) => status !== lead.status).map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        }
      />
    </li>
  );
}

function CardBody({
  lead,
  handle,
  menu,
  overlay = false,
}: {
  lead: BoardLead;
  handle?: ReactNode;
  menu?: ReactNode;
  overlay?: boolean;
}) {
  const subtitle = lead.company ?? lead.domain;
  return (
    <div
      className={cx(
        "rounded-lg border border-hairline bg-surface p-3",
        overlay && "rotate-1 shadow-xl ring-1 ring-action/30",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/admin/leads/${lead.id}`} className="block truncate text-sm font-semibold text-ink underline-offset-4 hover:underline">
            {lead.name}
          </Link>
          {subtitle ? <p className="truncate text-xs text-ink-muted">{subtitle}</p> : null}
        </div>
        {handle ?? (overlay ? <span className="flex size-7 items-center justify-center text-ink-muted"><GripIcon /></span> : null)}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[0.7rem] font-medium text-ink-muted">
          {CHANNEL_LABELS[lead.channel] ?? lead.channel}
        </span>
        {lead.nextFollowUpAt && !isClosedStatus(lead.status) ? <FollowUpDate at={lead.nextFollowUpAt} /> : null}
      </div>
      {menu || lead.status === "WON" ? (
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-hairline pt-2.5">
          {lead.status === "WON" ? (
            <Link href={`/admin/leads/${lead.id}#client`} className="text-xs font-medium text-success hover:underline">
              Convert to client
            </Link>
          ) : (
            <span />
          )}
          {menu}
        </div>
      ) : null}
    </div>
  );
}

function GripIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="size-4">
      <circle cx="5.5" cy="3.5" r="1.25" />
      <circle cx="10.5" cy="3.5" r="1.25" />
      <circle cx="5.5" cy="8" r="1.25" />
      <circle cx="10.5" cy="8" r="1.25" />
      <circle cx="5.5" cy="12.5" r="1.25" />
      <circle cx="10.5" cy="12.5" r="1.25" />
    </svg>
  );
}
