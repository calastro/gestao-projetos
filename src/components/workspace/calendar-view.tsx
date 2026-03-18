"use client";

import dayGridPlugin from "@fullcalendar/daygrid";
import interactionPlugin from "@fullcalendar/interaction";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/timegrid";
import ptBrLocale from "@fullcalendar/core/locales/pt-br";
import { addDays } from "date-fns";
import { CalendarRange, CircleCheckBig, Clock3, Flag, Milestone } from "lucide-react";
import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { CardShell } from "@/components/ui/card-shell";
import { formatDate, formatRelativeDate, getDueState } from "@/lib/utils";
import type { Board, BoardList, Card, Goal, ProjectFolder } from "@/types/app";

type CalendarViewProps = {
  activeBoardId?: string;
  boards: Board[];
  cards: Card[];
  folders: ProjectFolder[];
  goals: Goal[];
  lists: BoardList[];
  onEditCard: (card: Card) => void;
  onEditGoal: (goal: Goal) => void;
};

const CARD_PRIORITY_COLORS: Record<Card["priority"], string> = {
  high: "#fb923c",
  low: "#34d399",
  medium: "#22d3ee",
  urgent: "#fb7185",
};

function getCardDateRange(card: Card) {
  const startValue = card.start_date ?? card.due_date ?? card.created_at;
  const endValue = card.due_date ?? card.start_date ?? card.created_at;

  return {
    end: addDays(new Date(endValue), 1).toISOString(),
    start: new Date(startValue).toISOString(),
  };
}

function getGoalDateRange(goal: Goal) {
  const startValue = goal.start_date ?? goal.due_date ?? goal.created_at;
  const endValue = goal.due_date ?? goal.start_date ?? goal.created_at;

  return {
    end: addDays(new Date(endValue), 1).toISOString(),
    start: new Date(startValue).toISOString(),
  };
}

export function CalendarView({
  activeBoardId,
  boards,
  cards,
  folders,
  goals,
  lists,
  onEditCard,
  onEditGoal,
}: CalendarViewProps) {
  const boardMap = useMemo(() => new Map(boards.map((board) => [board.id, board])), [boards]);
  const folderMap = useMemo(() => new Map(folders.map((folder) => [folder.id, folder])), [folders]);
  const listMap = useMemo(() => new Map(lists.map((list) => [list.id, list])), [lists]);

  const events = useMemo(
    () => [
      ...cards.map((card) => {
        const list = listMap.get(card.list_id);
        const board = boardMap.get(card.board_id);
        const { end, start } = getCardDateRange(card);

        return {
          allDay: true,
          backgroundColor: CARD_PRIORITY_COLORS[card.priority],
          borderColor: CARD_PRIORITY_COLORS[card.priority],
          classNames: ["workspace-calendar-event", "workspace-calendar-card"],
          end,
          extendedProps: {
            boardId: card.board_id,
            dueState: getDueState(card.due_date, card.completed_at),
            kind: "card",
            label: list?.name ?? "Sem status",
          },
          id: `card:${card.id}`,
          start,
          textColor: "#020617",
          title: `${card.title}${board ? ` - ${board.name}` : ""}`,
        };
      }),
      ...goals.map((goal) => {
        const board = goal.board_id ? boardMap.get(goal.board_id) : null;
        const folder = goal.folder_id ? folderMap.get(goal.folder_id) : null;
        const { end, start } = getGoalDateRange(goal);
        const accent = folder?.color ?? "#a78bfa";

        return {
          allDay: true,
          backgroundColor: `${accent}22`,
          borderColor: accent,
          classNames: ["workspace-calendar-event", "workspace-calendar-goal"],
          end,
          extendedProps: {
            boardId: goal.board_id,
            category: goal.category,
            kind: "goal",
            label: board?.name ?? folder?.name ?? "Nivel projeto",
            unit: goal.unit,
          },
          id: `goal:${goal.id}`,
          start,
          textColor: "#e2e8f0",
          title: `${goal.title}${board ? ` - ${board.name}` : ""}`,
        };
      }),
    ],
    [boardMap, cards, folderMap, goals, listMap],
  );

  const highlightedEvents = useMemo(() => {
    return [
      ...cards.map((card) => ({
        id: card.id,
        kind: "card" as const,
        label:
          getDueState(card.due_date, card.completed_at) === "overdue"
            ? "Atrasado"
            : card.completed_at
              ? "Concluido"
              : "Entrega",
        title: card.title,
        when: card.due_date ?? card.start_date ?? card.created_at,
      })),
      ...goals.map((goal) => ({
        id: goal.id,
        kind: "goal" as const,
        label: "Meta",
        title: goal.title,
        when: goal.due_date ?? goal.start_date ?? goal.created_at,
      })),
    ]
      .sort((left, right) => new Date(left.when).getTime() - new Date(right.when).getTime())
      .slice(0, 7);
  }, [cards, goals]);

  const upcomingCount = cards.filter((card) => getDueState(card.due_date, card.completed_at) === "upcoming").length;
  const overdueCount = cards.filter((card) => getDueState(card.due_date, card.completed_at) === "overdue").length;
  const goalCount = goals.length;

  return (
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <CardShell className="overflow-hidden rounded-[30px] p-0">
        <div className="border-b border-white/10 px-5 py-5 md:px-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
                <CalendarRange size={14} />
                Agenda do projeto
              </p>
              <h3 className="mt-2 text-2xl font-semibold text-white">Calendario operacional</h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                Visualize cards e metas no tempo, com contexto de board, prazo e prioridade.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge>Board em foco: {boardMap.get(activeBoardId ?? "")?.name ?? "Projeto inteiro"}</Badge>
              <Badge>{events.length} itens planejados</Badge>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-[24px] border border-white/10 bg-white/5 px-4 py-4">
              <p className="text-xs font-semibold tracking-[0.16em] text-slate-400 uppercase">
                Proximos 7 dias
              </p>
              <p className="mt-2 text-3xl font-semibold text-white">{upcomingCount}</p>
              <p className="mt-1 text-sm text-slate-400">cards perto do vencimento</p>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-white/5 px-4 py-4">
              <p className="text-xs font-semibold tracking-[0.16em] text-slate-400 uppercase">Atrasos</p>
              <p className="mt-2 text-3xl font-semibold text-white">{overdueCount}</p>
              <p className="mt-1 text-sm text-slate-400">cards ja vencidos</p>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-white/5 px-4 py-4">
              <p className="text-xs font-semibold tracking-[0.16em] text-slate-400 uppercase">Metas</p>
              <p className="mt-2 text-3xl font-semibold text-white">{goalCount}</p>
              <p className="mt-1 text-sm text-slate-400">indicadores em acompanhamento</p>
            </div>
          </div>
        </div>

        <div className="workspace-calendar px-3 py-4 md:px-4">
          <FullCalendar
            buttonText={{
              day: "Dia",
              month: "Mes",
              timeGridWeek: "Semana",
              today: "Hoje",
            }}
            dayMaxEventRows={3}
            eventClick={(info) => {
              const [kind, rawId] = info.event.id.split(":");

              if (kind === "card") {
                const card = cards.find((item) => item.id === rawId);
                if (card) {
                  onEditCard(card);
                }
                return;
              }

              const goal = goals.find((item) => item.id === rawId);
              if (goal) {
                onEditGoal(goal);
              }
            }}
            events={events}
            headerToolbar={{
              center: "dayGridMonth,timeGridWeek,timeGridDay",
              left: "prev,next today",
              right: "",
            }}
            height="auto"
            initialView="dayGridMonth"
            locale={ptBrLocale}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
          />
        </div>
      </CardShell>

      <CardShell className="rounded-[30px]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
              <Milestone size={14} />
              Marcos
            </p>
            <h3 className="mt-2 text-xl font-semibold text-white">Proximos eventos</h3>
          </div>
          <Badge>{highlightedEvents.length}</Badge>
        </div>

        <div className="mt-5 space-y-3">
          {highlightedEvents.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-white/10 px-4 py-5 text-sm text-slate-400">
              Assim que cards e metas receberem datas, eles aparecerao aqui.
            </div>
          ) : (
            highlightedEvents.map((entry) => {
              const board =
                entry.kind === "card"
                  ? boardMap.get(cards.find((card) => card.id === entry.id)?.board_id ?? "")
                  : boardMap.get(goals.find((goal) => goal.id === entry.id)?.board_id ?? "");

              const handleOpen = () => {
                if (entry.kind === "card") {
                  const card = cards.find((item) => item.id === entry.id);
                  if (card) {
                    onEditCard(card);
                  }
                  return;
                }

                const goal = goals.find((item) => item.id === entry.id);
                if (goal) {
                  onEditGoal(goal);
                }
              };

              return (
                <button
                  className="w-full rounded-[24px] border border-white/10 bg-white/5 px-4 py-4 text-left transition hover:border-cyan-400/30 hover:bg-cyan-400/8"
                  key={`${entry.kind}-${entry.id}`}
                  onClick={handleOpen}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-white">{entry.title}</p>
                      <p className="mt-1 text-sm text-slate-400">
                        {entry.kind === "card" ? "Card" : "Meta"} · {entry.label}
                      </p>
                    </div>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-cyan-100">
                      {entry.kind === "card" ? <Flag size={16} /> : <CircleCheckBig size={16} />}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
                    <Badge>{formatDate(entry.when, "dd/MM/yyyy")}</Badge>
                    <Badge>{formatRelativeDate(entry.when)}</Badge>
                    {board ? <Badge>{board.name}</Badge> : null}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="mt-6 rounded-[24px] border border-cyan-400/15 bg-cyan-400/8 px-4 py-4">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-100">
            <Clock3 size={15} />
            Leitura rapida
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            Cards usam cor pela prioridade e metas aparecem como marcos de acompanhamento.
            Clique em qualquer item para abrir o cadastro correspondente.
          </p>
        </div>
      </CardShell>
    </section>
  );
}
