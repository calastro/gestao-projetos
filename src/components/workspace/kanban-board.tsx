"use client";

import {
  type CollisionDetection,
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  MouseSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
} from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CheckCircle2, CalendarClock, CheckSquare2, GripVertical, Plus, Search, UserRound } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardShell } from "@/components/ui/card-shell";
import { Input } from "@/components/ui/input";
import { cn, formatDate, formatRelativeDate, getDueState, initials } from "@/lib/utils";
import type { BoardList, Card, ProjectMember } from "@/types/app";

type KanbanBoardProps = {
  canEdit: boolean;
  cards: Card[];
  filters: {
    assigneeId: string;
    dueState: "all" | "overdue" | "upcoming";
    priority: "all" | "low" | "medium" | "high" | "urgent";
    search: string;
    status: string;
  };
  lists: BoardList[];
  members: ProjectMember[];
  onCompleteCard: (card: Card) => void;
  onCreateCard: (listId: string) => void;
  onEditCard: (card: Card) => void;
  onMoveCard: (cardId: string, targetListId: string, targetIndex: number) => void;
  onFilterChange: (
    key: "assigneeId" | "dueState" | "priority" | "search" | "status",
    value: string,
  ) => void;
  onResetFilters: () => void;
};

function CardSurface({
  canEdit,
  card,
  isDragging,
  members,
  onCompleteCard,
  onEditCard,
}: {
  canEdit: boolean;
  card: Card;
  isDragging?: boolean;
  members: ProjectMember[];
  onCompleteCard: (card: Card) => void;
  onEditCard: (card: Card) => void;
}) {
  const dueState = getDueState(card.due_date, card.completed_at);
  const assignee = members.find((member) => member.user.id === card.assignee_id)?.user;
  const checklistDone = card.checklist.filter((item) => item.is_done).length;

  return (
    <div
      className={cn(
        "rounded-[24px] border border-white/8 bg-slate-950/65 p-4 shadow-[0_18px_50px_-35px_rgba(34,211,238,0.5)] transition hover:border-cyan-400/25",
        isDragging && "rotate-[1deg] border-cyan-400/35 shadow-[0_24px_90px_-35px_rgba(34,211,238,0.7)]",
      )}
      onClick={() => onEditCard(card)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onEditCard(card);
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap gap-2">
          <button
            className={cn(
              "inline-flex h-8 items-center gap-2 rounded-full border px-3 text-xs font-semibold transition",
              card.priority === "low" && "border-emerald-400/25 bg-emerald-400/10 text-emerald-100",
              card.priority === "medium" && "border-cyan-400/25 bg-cyan-400/10 text-cyan-100",
              card.priority === "high" && "border-orange-400/25 bg-orange-400/10 text-orange-100",
              card.priority === "urgent" && "border-rose-400/25 bg-rose-400/10 text-rose-100",
            )}
            onClick={(event) => {
              event.stopPropagation();
            }}
            type="button"
          >
            {card.priority}
          </button>
          {card.labels.map((label) => (
            <Badge key={label.id}>
              <span className="mr-2 h-2 w-2 rounded-full" style={{ backgroundColor: label.color }} />
              {label.name}
            </Badge>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!card.completed_at ? (
            <button
              className="inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-100 transition hover:bg-emerald-400/20"
              disabled={!canEdit}
              onClick={(event) => {
                event.stopPropagation();
                onCompleteCard(card);
              }}
              title="Marcar como concluido"
              type="button"
            >
              <CheckCircle2 size={16} />
            </button>
          ) : null}
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-400">
            <GripVertical size={15} />
          </span>
        </div>
      </div>

      <h4 className="mt-4 text-base font-semibold text-white">{card.title}</h4>
      <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-400">
        {card.description || "Sem descricao adicionada."}
      </p>

      <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-300">
        <span className="inline-flex items-center gap-2">
          <CheckSquare2 size={14} />
          {checklistDone}/{card.checklist.length || 0} checklist
        </span>
        <span className="inline-flex items-center gap-2">
          <CalendarClock size={14} />
          {card.due_date ? formatDate(card.due_date, "dd/MM") : "Sem prazo"}
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium",
            dueState === "overdue" && "bg-rose-400/10 text-rose-200",
            dueState === "upcoming" && "bg-amber-400/10 text-amber-200",
            dueState === "today" && "bg-cyan-400/10 text-cyan-200",
            dueState === "neutral" && "bg-white/5 text-slate-300",
          )}
        >
          {card.completed_at
            ? "Concluido"
            : card.due_date
              ? formatRelativeDate(card.due_date)
              : "Sem pressao"}
        </div>

        <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">
          <UserRound size={12} />
          {assignee ? initials(assignee.full_name) : "NA"}
        </div>
      </div>
    </div>
  );
}

function SortableCard({
  canEdit,
  card,
  members,
  onCompleteCard,
  onEditCard,
}: {
  canEdit: boolean;
  card: Card;
  members: ProjectMember[];
  onCompleteCard: (card: Card) => void;
  onEditCard: (card: Card) => void;
}) {
  const { attributes, isDragging, listeners, setNodeRef, transform, transition } = useSortable({
    data: {
      card,
      listId: card.list_id,
      type: "card",
    },
    disabled: !canEdit,
    id: card.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <CardSurface
        canEdit={canEdit}
        card={card}
        isDragging={isDragging}
        members={members}
        onCompleteCard={onCompleteCard}
        onEditCard={onEditCard}
      />
    </div>
  );
}

function Column({
  canEdit,
  cards,
  isActiveDropZone,
  list,
  members,
  onCompleteCard,
  onCreateCard,
  onEditCard,
}: {
  canEdit: boolean;
  cards: Card[];
  isActiveDropZone?: boolean;
  list: BoardList;
  members: ProjectMember[];
  onCompleteCard: (card: Card) => void;
  onCreateCard: (listId: string) => void;
  onEditCard: (card: Card) => void;
}) {
  const { setNodeRef } = useDroppable({
    data: {
      listId: list.id,
      type: "list",
    },
    id: list.id,
  });

  return (
    <CardShell
      className={cn(
        "flex h-full min-h-[520px] flex-col rounded-[28px] bg-slate-950/45 p-4 transition",
        isActiveDropZone && "border-cyan-400/35 bg-cyan-400/10 shadow-[0_24px_90px_-45px_rgba(34,211,238,0.7)]",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: list.color }} />
          <div>
            <p className="font-semibold text-white">{list.name}</p>
            <p className="text-sm text-slate-400">{cards.length} cards</p>
          </div>
        </div>
        <Button disabled={!canEdit} onClick={() => onCreateCard(list.id)} variant="outline">
          <Plus size={16} />
        </Button>
      </div>

      <div className="scrollbar-thin mt-4 flex-1 space-y-3 overflow-y-auto pr-1" ref={setNodeRef}>
        <SortableContext items={cards.map((card) => card.id)} strategy={verticalListSortingStrategy}>
          {cards.map((card) => (
            <SortableCard
              canEdit={canEdit}
              card={card}
              key={card.id}
              members={members}
              onCompleteCard={onCompleteCard}
              onEditCard={onEditCard}
            />
          ))}
        </SortableContext>
      </div>
    </CardShell>
  );
}

export function KanbanBoard({
  canEdit,
  cards,
  filters,
  lists,
  members,
  onCompleteCard,
  onCreateCard,
  onEditCard,
  onMoveCard,
  onFilterChange,
  onResetFilters,
}: KanbanBoardProps) {
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [hoverListId, setHoverListId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 80, tolerance: 4 } }),
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  const collisionDetectionStrategy: CollisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args);

    if (pointerCollisions.length > 0) {
      return pointerCollisions;
    }

    const rectCollisions = rectIntersection(args);

    if (rectCollisions.length > 0) {
      return rectCollisions;
    }

    return closestCorners(args);
  };

  function matchesFilters(card: Card) {
    const dueState = getDueState(card.due_date, card.completed_at);
    const list = lists.find((item) => item.id === card.list_id);

    return (
      (filters.search === "" ||
        `${card.title} ${card.description ?? ""}`.toLowerCase().includes(filters.search.toLowerCase())) &&
      (filters.assigneeId === "all" || card.assignee_id === filters.assigneeId) &&
      (filters.priority === "all" || card.priority === filters.priority) &&
      (filters.dueState === "all" || dueState === filters.dueState) &&
      (filters.status === "all" || list?.id === filters.status)
    );
  }

  const filteredCards = cards.filter(matchesFilters);

  function resolveListId(overId: string | null, eventData?: { listId?: string; type?: string }) {
    if (!overId) {
      return null;
    }

    if (eventData?.type === "card") {
      return eventData.listId ?? null;
    }

    if (eventData?.type === "list") {
      return overId;
    }

    return overId;
  }

  function handleDragOver(event: DragOverEvent) {
    if (!canEdit) {
      return;
    }

    const overId = event.over?.id ? String(event.over.id) : null;
    const overData = event.over?.data.current as { listId?: string; type?: string } | undefined;
    setHoverListId(resolveListId(overId, overData));
  }

  function handleDragEnd(event: DragEndEvent) {
    if (!canEdit) {
      setActiveCardId(null);
      setHoverListId(null);
      return;
    }

    const activeId = String(event.active.id);
    const overId = event.over?.id ? String(event.over.id) : null;

    if (!overId) {
      setActiveCardId(null);
      setHoverListId(null);
      return;
    }

    const overData = event.over?.data.current as { listId?: string; type?: string } | undefined;
    const targetListId = resolveListId(overId, overData);

    if (!targetListId) {
      setActiveCardId(null);
      setHoverListId(null);
      return;
    }

    const targetCards = cards.filter((card) => card.list_id === targetListId);
    const targetIndex =
      overData?.type === "card" ? targetCards.findIndex((card) => card.id === overId) : targetCards.length;

    onMoveCard(activeId, targetListId, targetIndex < 0 ? targetCards.length : targetIndex);

    requestAnimationFrame(() => {
      setActiveCardId(null);
      setHoverListId(null);
    });
  }

  return (
    <section className="min-w-0 space-y-4">
      <CardShell className="rounded-[28px] p-4">
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))_auto]">
          <label className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-500" size={16} />
            <Input
              className="pl-10"
              onChange={(event) => onFilterChange("search", event.target.value)}
              placeholder="Buscar por titulo ou descricao"
              value={filters.search}
            />
          </label>

          <select
            className="h-11 rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none"
            onChange={(event) => onFilterChange("status", event.target.value)}
            value={filters.status}
          >
            <option value="all">Todos os status</option>
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>

          <select
            className="h-11 rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none"
            onChange={(event) => onFilterChange("assigneeId", event.target.value)}
            value={filters.assigneeId}
          >
            <option value="all">Todos os responsaveis</option>
            {members.map((member) => (
              <option key={member.user.id} value={member.user.id}>
                {member.user.full_name}
              </option>
            ))}
          </select>

          <select
            className="h-11 rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none"
            onChange={(event) => onFilterChange("priority", event.target.value)}
            value={filters.priority}
          >
            <option value="all">Todas as prioridades</option>
            <option value="low">Baixa</option>
            <option value="medium">Media</option>
            <option value="high">Alta</option>
            <option value="urgent">Urgente</option>
          </select>

          <select
            className="h-11 rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none"
            onChange={(event) => onFilterChange("dueState", event.target.value)}
            value={filters.dueState}
          >
            <option value="all">Todos os prazos</option>
            <option value="upcoming">Proximos 7 dias</option>
            <option value="overdue">Atrasados</option>
          </select>

          <Button onClick={onResetFilters} variant="secondary">
            Limpar
          </Button>
        </div>
      </CardShell>

      <DndContext
        collisionDetection={collisionDetectionStrategy}
        onDragEnd={handleDragEnd}
        onDragOver={handleDragOver}
        onDragStart={(event) => {
          if (!canEdit) {
            return;
          }

          setActiveCardId(String(event.active.id));
        }}
        onDragCancel={() => {
          setActiveCardId(null);
          setHoverListId(null);
        }}
        measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
        sensors={sensors}
      >
        <div className="grid min-w-0 gap-4 xl:grid-cols-2 2xl:grid-cols-4">
          {lists.map((list) => (
            <Column
              cards={filteredCards.filter((card) => card.list_id === list.id)}
              canEdit={canEdit}
              isActiveDropZone={hoverListId === list.id}
              key={list.id}
              list={list}
              members={members}
              onCompleteCard={onCompleteCard}
              onCreateCard={onCreateCard}
              onEditCard={onEditCard}
            />
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {activeCardId && cards.find((card) => card.id === activeCardId) ? (
            <div className="w-[320px] max-w-[88vw]">
              <CardSurface
                canEdit={canEdit}
                card={cards.find((card) => card.id === activeCardId)!}
                isDragging
                members={members}
                onCompleteCard={onCompleteCard}
                onEditCard={onEditCard}
              />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </section>
  );
}
