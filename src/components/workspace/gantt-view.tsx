"use client";

import { addDays, differenceInCalendarDays, subDays } from "date-fns";
import { CalendarRange, Flag, Milestone, Route, Rows4 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardShell } from "@/components/ui/card-shell";
import { formatDate, formatRelativeDate, getDueState, percent } from "@/lib/utils";
import type { Board, Card, Goal, ProjectFolder } from "@/types/app";

type TimelineViewMode = "Month" | "Week" | "Year";

type GanttViewProps = {
  activeBoardId?: string;
  boards: Board[];
  cards: Card[];
  folders: ProjectFolder[];
  goals: Goal[];
  onEditCard: (card: Card) => void;
  onEditGoal: (goal: Goal) => void;
};

type TimelineTask = {
  custom_class: string;
  description: string;
  end: string;
  id: string;
  kind: "card" | "goal";
  name: string;
  progress: number;
  start: string;
};

const VIEW_MODES: TimelineViewMode[] = ["Week", "Month", "Year"];

function formatDateISO(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toISOString().slice(0, 10);
}

function buildCardTask(card: Card) {
  const startBase = card.start_date ?? subDays(new Date(card.due_date ?? card.created_at), 2);
  const endBase = card.due_date ?? addDays(new Date(card.start_date ?? card.created_at), 3);
  const checklistTotal = card.checklist.length;
  const checklistDone = checklistTotal
    ? Math.round((card.checklist.filter((item) => item.is_done).length / checklistTotal) * 100)
    : 0;

  return {
    custom_class: `task-card priority-${card.priority}`,
    description: card.description ?? "Card do projeto",
    end: formatDateISO(endBase),
    id: `card:${card.id}`,
    kind: "card" as const,
    name: card.title,
    progress: card.completed_at ? 100 : checklistDone,
    start: formatDateISO(startBase),
  };
}

function buildGoalTask(goal: Goal) {
  const startBase = goal.start_date ?? subDays(new Date(goal.due_date ?? goal.created_at), 5);
  const endBase = goal.due_date ?? addDays(new Date(goal.start_date ?? goal.created_at), 7);

  return {
    custom_class: `task-goal direction-${goal.direction}`,
    description: goal.description ?? "Meta do projeto",
    end: formatDateISO(endBase),
    id: `goal:${goal.id}`,
    kind: "goal" as const,
    name: goal.title,
    progress: percent(goal.current_value, goal.target_value),
    start: formatDateISO(startBase),
  };
}

export function GanttView({
  activeBoardId,
  boards,
  cards,
  folders,
  goals,
  onEditCard,
  onEditGoal,
}: GanttViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<TimelineViewMode>("Week");

  const tasks = useMemo<TimelineTask[]>(
    () => [...cards.map(buildCardTask), ...goals.map(buildGoalTask)],
    [cards, goals],
  );

  const boardMap = useMemo(() => new Map(boards.map((board) => [board.id, board])), [boards]);
  const folderMap = useMemo(() => new Map(folders.map((folder) => [folder.id, folder])), [folders]);
  const activeBoard = activeBoardId ? boardMap.get(activeBoardId) : null;

  const soonestDue = useMemo(() => {
    const datedItems = [
      ...cards
        .filter((card) => card.due_date)
        .map((card) => ({ id: card.id, kind: "card" as const, title: card.title, when: card.due_date! })),
      ...goals
        .filter((goal) => goal.due_date)
        .map((goal) => ({ id: goal.id, kind: "goal" as const, title: goal.title, when: goal.due_date! })),
    ].sort((left, right) => new Date(left.when).getTime() - new Date(right.when).getTime());

    return datedItems.slice(0, 6);
  }, [cards, goals]);

  useEffect(() => {
    let mounted = true;
    let ganttInstance: { destroy?: () => void } | null = null;
    const container = containerRef.current;

    async function renderChart() {
      if (!container) {
        return;
      }

      const { default: Gantt } = await import("frappe-gantt");

      if (!mounted || !container) {
        return;
      }

      container.innerHTML = "";

      ganttInstance = new Gantt(container, tasks, {
        auto_move_label: true,
        bar_height: 24,
        container_height: 500,
        language: "pt",
        on_click: (task) => {
          const [kind, rawId] = task.id.split(":");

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
        },
        popup: ({ add_action, set_details, set_subtitle, set_title, task }) => {
          const [kind, rawId] = task.id.split(":");
          const label = kind === "card" ? "Card" : "Meta";
          const taskDescription =
            typeof task.description === "string" && task.description.trim()
              ? task.description
              : "Sem descricao.";
          const source =
            kind === "card"
              ? cards.find((item) => item.id === rawId)
              : goals.find((item) => item.id === rawId);

          set_title(task.name);
          set_subtitle(`${label} · ${formatDate(task.start, "dd/MM")} ate ${formatDate(task.end, "dd/MM")}`);
          set_details(taskDescription);
          add_action("Abrir", () => {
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
          });

          if (source && "board_id" in source && source.board_id) {
            const board = boardMap.get(source.board_id);
            if (board) {
              add_action(board.name, () => undefined);
            }
          }
        },
        popup_on: "click",
        readonly: true,
        readonly_dates: true,
        readonly_progress: true,
        scroll_to: "today",
        today_button: true,
        view_mode: viewMode,
        view_mode_select: false,
      });
    }

    renderChart();

    return () => {
      mounted = false;
      ganttInstance?.destroy?.();
      if (container) {
        container.innerHTML = "";
      }
    };
  }, [boardMap, cards, goals, onEditCard, onEditGoal, tasks, viewMode]);

  const overdueCards = cards.filter((card) => getDueState(card.due_date, card.completed_at) === "overdue").length;
  const rangeDays = tasks.length
    ? differenceInCalendarDays(
        new Date(tasks.reduce((max, task) => (task.end > max ? task.end : max), tasks[0].end)),
        new Date(tasks.reduce((min, task) => (task.start < min ? task.start : min), tasks[0].start)),
      )
    : 0;

  return (
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <CardShell className="overflow-hidden rounded-[30px] p-0">
        <div className="border-b border-white/10 px-5 py-5 md:px-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
                <Route size={14} />
                Linha do tempo
              </p>
              <h3 className="mt-2 text-2xl font-semibold text-white">Gantt executivo</h3>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                Um panorama temporal das entregas e metas do projeto, ideal para acompanhamento gerencial.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {VIEW_MODES.map((mode) => (
                <Button
                  className="min-w-24"
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  variant={viewMode === mode ? "primary" : "outline"}
                >
                  {mode === "Week" ? "Semana" : mode === "Month" ? "Mes" : "Ano"}
                </Button>
              ))}
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-[24px] border border-white/10 bg-white/5 px-4 py-4">
              <p className="text-xs font-semibold tracking-[0.16em] text-slate-400 uppercase">Itens no cronograma</p>
              <p className="mt-2 text-3xl font-semibold text-white">{tasks.length}</p>
              <p className="mt-1 text-sm text-slate-400">
                cards e metas com janela temporal definida
              </p>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-white/5 px-4 py-4">
              <p className="text-xs font-semibold tracking-[0.16em] text-slate-400 uppercase">Horizonte total</p>
              <p className="mt-2 text-3xl font-semibold text-white">{Math.max(rangeDays, 0)}</p>
              <p className="mt-1 text-sm text-slate-400">dias entre o primeiro e o ultimo marco</p>
            </div>
            <div className="rounded-[24px] border border-white/10 bg-white/5 px-4 py-4">
              <p className="text-xs font-semibold tracking-[0.16em] text-slate-400 uppercase">Atrasos</p>
              <p className="mt-2 text-3xl font-semibold text-white">{overdueCards}</p>
              <p className="mt-1 text-sm text-slate-400">cards em estado critico</p>
            </div>
          </div>
        </div>

        <div className="workspace-gantt px-4 py-5">
          {tasks.length === 0 ? (
            <div className="rounded-[28px] border border-dashed border-white/10 px-6 py-10 text-center text-sm text-slate-400">
              Assim que cards e metas receberem datas, o cronograma aparecera aqui.
            </div>
          ) : (
            <div className="rounded-[28px] border border-white/10 bg-slate-950/45 p-3">
              <div ref={containerRef} />
            </div>
          )}
        </div>
      </CardShell>

      <CardShell className="rounded-[30px]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
              <Rows4 size={14} />
              Leitura lateral
            </p>
            <h3 className="mt-2 text-xl font-semibold text-white">Marco por marco</h3>
          </div>
          <Badge>{activeBoard?.name ?? "Projeto"}</Badge>
        </div>

        <div className="mt-5 space-y-3">
          {soonestDue.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-white/10 px-4 py-5 text-sm text-slate-400">
              Sem prazos cadastrados para mostrar no cronograma.
            </div>
          ) : (
            soonestDue.map((item) => {
              const card = item.kind === "card" ? cards.find((entry) => entry.id === item.id) : null;
              const goal = item.kind === "goal" ? goals.find((entry) => entry.id === item.id) : null;
              const scopeBoard = card ? boardMap.get(card.board_id) : goal?.board_id ? boardMap.get(goal.board_id) : null;
              const scopeFolder =
                goal?.folder_id ? folderMap.get(goal.folder_id) : scopeBoard?.folder_id ? folderMap.get(scopeBoard.folder_id) : null;

              return (
                <button
                  className="w-full rounded-[24px] border border-white/10 bg-white/5 px-4 py-4 text-left transition hover:border-cyan-400/30 hover:bg-cyan-400/8"
                  key={`${item.kind}-${item.id}`}
                  onClick={() => {
                    if (card) {
                      onEditCard(card);
                      return;
                    }

                    if (goal) {
                      onEditGoal(goal);
                    }
                  }}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-white">{item.title}</p>
                      <p className="mt-1 text-sm text-slate-400">
                        {item.kind === "card" ? "Card operacional" : "Meta de acompanhamento"}
                      </p>
                    </div>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-cyan-100">
                      {item.kind === "card" ? <Flag size={16} /> : <Milestone size={16} />}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-300">
                    <Badge>{formatDate(item.when, "dd/MM/yyyy")}</Badge>
                    <Badge>{formatRelativeDate(item.when)}</Badge>
                    {scopeBoard ? <Badge>{scopeBoard.name}</Badge> : null}
                    {scopeFolder ? <Badge>{scopeFolder.name}</Badge> : null}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="mt-6 rounded-[24px] border border-cyan-400/15 bg-cyan-400/8 px-4 py-4">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-100">
            <CalendarRange size={15} />
            Como usar
          </p>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            A timeline mistura cards e metas. Clique em uma barra para abrir o item e mude a escala
            entre semana, mes e ano para decidir com que nivel de detalhe quer acompanhar.
          </p>
        </div>
      </CardShell>
    </section>
  );
}
