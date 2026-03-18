"use client";

import { CalendarRange, Flag, Layers3, Tag, Trash2, UserRound, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Board, BoardList, Card, CardFormValues, ProjectMember } from "@/types/app";

type TaskDialogProps = {
  boards: Board[];
  card: Card | null;
  currentUserId: string;
  lists: BoardList[];
  members: ProjectMember[];
  onClose: () => void;
  onDelete: (cardId: string) => Promise<void>;
  onSave: (values: CardFormValues) => Promise<void>;
  open: boolean;
  projectId: string;
  readOnly?: boolean;
  seedListId?: string;
};

const PRIORITY_OPTIONS: Array<{
  label: string;
  tone: string;
  value: CardFormValues["priority"];
}> = [
  {
    label: "Baixa",
    tone: "border-emerald-400/25 bg-emerald-400/10 text-emerald-100 hover:border-emerald-300/50",
    value: "low",
  },
  {
    label: "Media",
    tone: "border-cyan-400/25 bg-cyan-400/10 text-cyan-100 hover:border-cyan-300/50",
    value: "medium",
  },
  {
    label: "Alta",
    tone: "border-amber-400/25 bg-amber-400/10 text-amber-100 hover:border-amber-300/50",
    value: "high",
  },
  {
    label: "Urgente",
    tone: "border-rose-400/25 bg-rose-400/10 text-rose-100 hover:border-rose-300/50",
    value: "urgent",
  },
];

function makeDefaultValues(projectId: string, assigneeId = ""): CardFormValues {
  return {
    assignee_id: assigneeId,
    board_id: "",
    checklist: [{ is_done: false, title: "" }],
    description: "",
    due_date: "",
    labels: "",
    list_id: "",
    priority: "medium",
    project_id: projectId,
    start_date: "",
    title: "",
  };
}

export function TaskDialog({
  boards,
  card,
  currentUserId,
  lists,
  members,
  onClose,
  onDelete,
  onSave,
  open,
  projectId,
  readOnly = false,
  seedListId,
}: TaskDialogProps) {
  const defaultAssigneeId = useMemo(() => {
    if (members.length === 1) {
      return members[0].user.id;
    }

    return members.find((member) => member.user.id === currentUserId)?.user.id ?? "";
  }, [currentUserId, members]);

  const [values, setValues] = useState<CardFormValues>(makeDefaultValues(projectId, defaultAssigneeId));
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setLocalError(null);

    if (card) {
      setValues({
        assignee_id: card.assignee_id ?? defaultAssigneeId,
        board_id: card.board_id,
        checklist:
          card.checklist.length > 0
            ? card.checklist.map((item) => ({
                id: item.id,
                is_done: item.is_done,
                title: item.title,
              }))
            : [{ is_done: false, title: "" }],
        description: card.description ?? "",
        due_date: card.due_date ?? "",
        id: card.id,
        labels: card.labels.map((label) => label.name).join(", "),
        list_id: card.list_id,
        priority: card.priority,
        project_id: card.project_id,
        start_date: card.start_date ?? "",
        title: card.title,
      });
      return;
    }

    const seededList = lists.find((item) => item.id === seedListId);
    const firstBoard = boards.find((item) => item.id === seededList?.board_id) ?? boards[0];
    const firstList = seededList ?? lists.find((item) => item.board_id === firstBoard?.id) ?? lists[0];

    setValues({
      ...makeDefaultValues(projectId, defaultAssigneeId),
      board_id: firstBoard?.id ?? "",
      list_id: firstList?.id ?? "",
    });
  }, [boards, card, defaultAssigneeId, lists, open, projectId, seedListId]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (readOnly) {
      return;
    }

    if (!values.board_id || !values.list_id) {
      setLocalError("Selecione um board e um status antes de salvar.");
      return;
    }

    if (values.start_date && values.due_date && values.due_date < values.start_date) {
      setLocalError("A data de vencimento precisa ser igual ou posterior a data de inicio.");
      return;
    }

    setPending(true);
    setLocalError(null);

    try {
      await onSave(values);
    } finally {
      setPending(false);
    }
  }

  async function handleDelete() {
    if (!card || readOnly) {
      return;
    }

    setPending(true);

    try {
      await onDelete(card.id);
    } finally {
      setPending(false);
    }
  }

  if (!open) {
    return null;
  }

  const filteredLists = lists.filter((list) => list.board_id === values.board_id);
  const singleMemberOnly = members.length === 1;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-3 backdrop-blur md:items-center md:p-5">
      <div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-[32px] border border-white/10 bg-slate-900 shadow-[0_30px_120px_-45px_rgba(14,165,233,0.6)]">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 md:px-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
              {readOnly ? "Detalhes do card" : card ? "Editar card" : "Novo card"}
            </p>
            <h3 className="font-mono text-2xl font-semibold text-white">
              {readOnly ? card?.title ?? "Visualizar card" : card ? "Ajustar entrega" : "Registrar nova entrega"}
            </h3>
            <p className="text-sm leading-6 text-slate-400">
              {readOnly
                ? "Visualize os detalhes do card, checklist, prioridade e prazo sem editar nada."
                : "Preencha o essencial, escolha datas pelo calendario e salve sem precisar dar zoom."}
            </p>
          </div>

          <button
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 text-slate-300 transition hover:bg-white/5 hover:text-white"
            onClick={onClose}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <form className="flex min-h-0 flex-1 flex-col" onSubmit={handleSubmit}>
          <fieldset className="min-h-0 flex-1 border-0 p-0" disabled={readOnly || pending}>
          <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 md:px-6">
            <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="space-y-4 rounded-[28px] border border-white/10 bg-slate-950/35 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Layers3 size={16} />
                  Informacoes principais
                </div>

                <label className="space-y-2">
                  <span className="text-sm text-slate-300">Titulo</span>
                  <Input
                    onChange={(event) =>
                      setValues((state) => ({ ...state, title: event.target.value }))
                    }
                    placeholder="Ex.: Fechar layout da dashboard"
                    required
                    value={values.title}
                  />
                </label>

                <label className="space-y-2">
                  <span className="text-sm text-slate-300">Descricao</span>
                  <Textarea
                    className="min-h-32"
                    onChange={(event) =>
                      setValues((state) => ({ ...state, description: event.target.value }))
                    }
                    placeholder="Contexto, objetivo e observacoes da entrega"
                    value={values.description}
                  />
                </label>

                <label className="space-y-2">
                  <span className="text-sm text-slate-300">Etiquetas</span>
                  <Input
                    onChange={(event) =>
                      setValues((state) => ({ ...state, labels: event.target.value }))
                    }
                    placeholder="produto, ux, sprint"
                    value={values.labels}
                  />
                  <span className="inline-flex items-center gap-2 text-xs text-slate-500">
                    <Tag size={12} />
                    Separe por virgula
                  </span>
                </label>
              </div>

              <div className="space-y-4 rounded-[28px] border border-white/10 bg-slate-950/35 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <UserRound size={16} />
                  Organizacao
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2">
                    <span className="text-sm text-slate-300">Board</span>
                    <select
                      className="h-12 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none transition focus:border-cyan-400/60"
                      onChange={(event) =>
                        setValues((state) => ({
                          ...state,
                          board_id: event.target.value,
                          list_id: lists.find((list) => list.board_id === event.target.value)?.id ?? "",
                        }))
                      }
                      value={values.board_id}
                    >
                      <option value="">Selecione</option>
                      {boards.map((board) => (
                        <option key={board.id} value={board.id}>
                          {board.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-2">
                    <span className="text-sm text-slate-300">Status</span>
                    <select
                      className="h-12 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none transition focus:border-cyan-400/60"
                      onChange={(event) =>
                        setValues((state) => ({ ...state, list_id: event.target.value }))
                      }
                      value={values.list_id}
                    >
                      <option value="">Selecione</option>
                      {filteredLists.map((list) => (
                        <option key={list.id} value={list.id}>
                          {list.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="space-y-2">
                  <span className="text-sm text-slate-300">Responsavel</span>
                  <select
                    className={cn(
                      "h-12 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none transition focus:border-cyan-400/60",
                      singleMemberOnly && "cursor-not-allowed opacity-90",
                    )}
                    disabled={singleMemberOnly}
                    onChange={(event) =>
                      setValues((state) => ({ ...state, assignee_id: event.target.value }))
                    }
                    value={values.assignee_id}
                  >
                    {singleMemberOnly ? null : <option value="">Sem responsavel</option>}
                    {members.map((member) => (
                      <option key={member.user.id} value={member.user.id}>
                        {member.user.full_name}
                      </option>
                    ))}
                  </select>
                  <p className="text-xs text-slate-500">
                    {singleMemberOnly
                      ? "Como so existe voce no projeto, o card fica automaticamente no seu nome."
                      : "Escolha quem fica responsavel pela entrega."}
                  </p>
                </label>

                <div className="space-y-2">
                  <span className="inline-flex items-center gap-2 text-sm text-slate-300">
                    <Flag size={14} />
                    Prioridade
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    {PRIORITY_OPTIONS.map((option) => (
                      <button
                        className={cn(
                          "rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition",
                          option.tone,
                          values.priority === option.value
                            ? "ring-2 ring-white/20"
                            : "opacity-85 hover:opacity-100",
                        )}
                        key={option.value}
                        onClick={() =>
                          setValues((state) => ({ ...state, priority: option.value }))
                        }
                        type="button"
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-[28px] border border-white/10 bg-slate-950/35 p-4">
              <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
                <CalendarRange size={16} />
                Planejamento
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <DatePicker
                  align="start"
                  label="Inicio"
                  onChange={(value) => setValues((state) => ({ ...state, start_date: value }))}
                  placeholder="Quando esse trabalho comeca?"
                  value={values.start_date}
                />
                <DatePicker
                  align="end"
                  label="Vencimento"
                  onChange={(value) => setValues((state) => ({ ...state, due_date: value }))}
                  placeholder="Quando essa entrega precisa terminar?"
                  value={values.due_date}
                />
              </div>
            </div>

            <div className="space-y-4 rounded-[28px] border border-white/10 bg-slate-950/35 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-white">Checklist / subtarefas</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Quebre a entrega em pequenos passos para facilitar acompanhamento.
                  </p>
                </div>
                <Button
                  className="shrink-0"
                  disabled={readOnly}
                  onClick={() =>
                    setValues((state) => ({
                      ...state,
                      checklist: [...state.checklist, { is_done: false, title: "" }],
                    }))
                  }
                  variant="outline"
                >
                  Adicionar item
                </Button>
              </div>

              <div className="space-y-3">
                {values.checklist.map((item, index) => (
                  <div
                    className="grid gap-3 rounded-[22px] border border-white/10 bg-slate-950/50 p-3 md:grid-cols-[auto_1fr_auto]"
                    key={`${item.id ?? "new"}-${index}`}
                  >
                    <label className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                      <input
                        checked={item.is_done}
                        onChange={(event) =>
                          setValues((state) => ({
                            ...state,
                            checklist: state.checklist.map((entry, entryIndex) =>
                              entryIndex === index
                                ? { ...entry, is_done: event.target.checked }
                                : entry,
                            ),
                          }))
                        }
                        type="checkbox"
                      />
                    </label>

                    <Input
                      onChange={(event) =>
                        setValues((state) => ({
                          ...state,
                          checklist: state.checklist.map((entry, entryIndex) =>
                            entryIndex === index ? { ...entry, title: event.target.value } : entry,
                          ),
                        }))
                      }
                      placeholder="Descreva a subtarefa"
                      value={item.title}
                    />

                    <Button
                      onClick={() =>
                        setValues((state) => ({
                          ...state,
                          checklist:
                            state.checklist.length === 1
                              ? [{ is_done: false, title: "" }]
                              : state.checklist.filter((_, entryIndex) => entryIndex !== index),
                        }))
                      }
                      variant="ghost"
                    >
                      Remover
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            {localError ? (
              <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
                {localError}
              </div>
            ) : null}
          </div>
          </fieldset>

          <div className="flex flex-col-reverse gap-3 border-t border-white/10 bg-slate-900/95 px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
            <div>
              {card && !readOnly ? (
                <Button className="gap-2" disabled={pending} onClick={handleDelete} variant="danger">
                  {pending ? <Spinner /> : <Trash2 size={16} />}
                  Excluir
                </Button>
              ) : null}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button disabled={pending} onClick={onClose} variant="secondary">
                {readOnly ? "Fechar" : "Cancelar"}
              </Button>
              {!readOnly ? (
                <Button className="gap-2" disabled={pending} type="submit">
                  {pending ? <Spinner /> : null}
                  Salvar card
                </Button>
              ) : null}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
