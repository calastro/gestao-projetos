"use client";

import { CheckCheck, Clock3, ListTodo, SquarePen } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardShell } from "@/components/ui/card-shell";
import { formatDate, percent } from "@/lib/utils";
import type { Board, Card } from "@/types/app";

type ChecklistViewProps = {
  boards: Board[];
  canEdit: boolean;
  cards: Card[];
  onEditCard: (card: Card) => void;
  onToggleItem: (itemId: string, isDone: boolean) => Promise<void>;
};

export function ChecklistView({ boards, canEdit, cards, onEditCard, onToggleItem }: ChecklistViewProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | "done" | "pending">("pending");
  const [pendingItemId, setPendingItemId] = useState("");

  const cardsWithChecklist = useMemo(
    () =>
      cards
        .filter((card) => card.checklist.length > 0)
        .filter((card) => {
          if (statusFilter === "all") {
            return true;
          }

          const hasPending = card.checklist.some((item) => !item.is_done);
          return statusFilter === "pending" ? hasPending : !hasPending;
        })
        .sort((left, right) => {
          const leftProgress = percent(left.checklist.filter((item) => item.is_done).length, left.checklist.length);
          const rightProgress = percent(right.checklist.filter((item) => item.is_done).length, right.checklist.length);
          return leftProgress - rightProgress;
        }),
    [cards, statusFilter],
  );

  return (
    <section className="space-y-4">
      <CardShell className="rounded-[30px] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
              <ListTodo size={14} />
              Central de checklist
            </p>
            <h3 className="mt-2 text-xl font-semibold text-white">Subtarefas fora do kanban</h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
              Gerencie as subtarefas dos cards em uma visao separada, mais direta e responsiva.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setStatusFilter("pending")} variant={statusFilter === "pending" ? "primary" : "outline"}>
              Pendentes
            </Button>
            <Button onClick={() => setStatusFilter("done")} variant={statusFilter === "done" ? "primary" : "outline"}>
              Concluidos
            </Button>
            <Button onClick={() => setStatusFilter("all")} variant={statusFilter === "all" ? "primary" : "outline"}>
              Todos
            </Button>
          </div>
        </div>
      </CardShell>

      {cardsWithChecklist.length === 0 ? (
        <CardShell className="rounded-[30px] p-8 text-center">
          <p className="font-semibold text-white">Nenhum checklist encontrado neste filtro.</p>
          <p className="mt-2 text-sm text-slate-400">
            Adicione subtarefas nos cards para acompanhar a execucao aqui.
          </p>
        </CardShell>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {cardsWithChecklist.map((card) => {
            const doneItems = card.checklist.filter((item) => item.is_done).length;
            const progress = percent(doneItems, card.checklist.length);
            const board = boards.find((entry) => entry.id === card.board_id);

            return (
              <CardShell className="rounded-[28px]" key={card.id}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-white">{card.title}</p>
                    <p className="mt-1 text-sm text-slate-400">
                      {card.description || "Sem descricao complementar."}
                    </p>
                  </div>
                  <Button className="gap-2 shrink-0" onClick={() => onEditCard(card)} variant="outline">
                    <SquarePen size={15} />
                    {canEdit ? "Abrir card" : "Ver card"}
                  </Button>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-300">
                  {board ? <Badge>{board.name}</Badge> : null}
                  <Badge>{doneItems}/{card.checklist.length} concluidos</Badge>
                  <Badge>{card.due_date ? `Prazo ${formatDate(card.due_date, "dd/MM")}` : "Sem prazo"}</Badge>
                </div>

                <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-cyan-400" style={{ width: `${progress}%` }} />
                </div>

                <div className="mt-4 space-y-3">
                  {card.checklist.map((item) => (
                    <label
                      className="flex items-start gap-3 rounded-[22px] border border-white/10 bg-slate-950/45 px-4 py-3"
                      key={item.id}
                    >
                      <input
                        checked={item.is_done}
                        className="mt-1 h-4 w-4 accent-cyan-400"
                        disabled={!canEdit || pendingItemId === item.id}
                        onChange={async (event) => {
                          setPendingItemId(item.id);

                          try {
                            await onToggleItem(item.id, event.target.checked);
                          } finally {
                            setPendingItemId("");
                          }
                        }}
                        type="checkbox"
                      />
                      <div className="min-w-0 flex-1">
                        <p className={item.is_done ? "text-sm text-slate-500 line-through" : "text-sm text-slate-100"}>
                          {item.title}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>

                <div className="mt-5 rounded-[22px] border border-cyan-400/15 bg-cyan-400/8 px-4 py-3 text-sm text-slate-300">
                  <p className="inline-flex items-center gap-2 font-semibold text-cyan-100">
                    {progress === 100 ? <CheckCheck size={15} /> : <Clock3 size={15} />}
                    {progress === 100 ? "Checklist finalizado" : "Checklist em andamento"}
                  </p>
                  <p className="mt-2">
                    Use esta area para acompanhar subtarefas sem depender da navegacao do board.
                  </p>
                </div>
              </CardShell>
            );
          })}
        </div>
      )}
    </section>
  );
}
