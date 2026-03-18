"use client";

import { BarChart3, CalendarRange, FolderOpen, Gauge, Target, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Board, Goal, GoalFormValues, ProjectFolder, ProjectMember } from "@/types/app";

type GoalDialogProps = {
  boards: Board[];
  currentBoardId?: string;
  currentFolderId?: string | null;
  currentUserId: string;
  folders: ProjectFolder[];
  goal: Goal | null;
  members: ProjectMember[];
  onClose: () => void;
  onDelete?: (goalId: string) => Promise<void>;
  onSave: (values: GoalFormValues) => Promise<void>;
  open: boolean;
  projectId: string;
  readOnly?: boolean;
};

const DIRECTION_OPTIONS: Array<{
  description: string;
  label: string;
  tone: string;
  value: GoalFormValues["direction"];
}> = [
  {
    description: "Use quando o objetivo e crescer um indicador.",
    label: "Aumentar",
    tone: "border-emerald-400/25 bg-emerald-400/10 text-emerald-100",
    value: "increase",
  },
  {
    description: "Use quando a meta e reduzir desperdicio, atraso ou custo.",
    label: "Reduzir",
    tone: "border-rose-400/25 bg-rose-400/10 text-rose-100",
    value: "decrease",
  },
  {
    description: "Use quando a meta e sustentar um patamar minimo.",
    label: "Manter",
    tone: "border-cyan-400/25 bg-cyan-400/10 text-cyan-100",
    value: "maintain",
  },
];

function makeDefaultValues(params: {
  currentBoardId?: string;
  currentFolderId?: string | null;
  currentUserId: string;
  projectId: string;
}): GoalFormValues {
  return {
    baseline_value: 0,
    board_id: params.currentBoardId ?? "",
    category: "Operacional",
    current_value: 0,
    description: "",
    direction: "increase",
    due_date: "",
    folder_id: params.currentFolderId ?? "",
    metric_name: "",
    owner_id: params.currentUserId,
    project_id: params.projectId,
    start_date: "",
    target_value: 100,
    title: "",
    unit: "%",
  };
}

export function GoalDialog({
  boards,
  currentBoardId,
  currentFolderId,
  currentUserId,
  folders,
  goal,
  members,
  onClose,
  onDelete,
  onSave,
  open,
  projectId,
  readOnly = false,
}: GoalDialogProps) {
  const [values, setValues] = useState<GoalFormValues>(
    makeDefaultValues({ currentBoardId, currentFolderId, currentUserId, projectId }),
  );
  const [pending, setPending] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const defaultOwnerId = useMemo(() => {
    if (members.length === 1) {
      return members[0].user.id;
    }

    return members.find((member) => member.user.id === currentUserId)?.user.id ?? "";
  }, [currentUserId, members]);

  useEffect(() => {
    if (!open) {
      return;
    }

    setLocalError(null);

    if (goal) {
      setValues({
        baseline_value: goal.baseline_value,
        board_id: goal.board_id ?? "",
        category: goal.category,
        current_value: goal.current_value,
        description: goal.description ?? "",
        direction: goal.direction,
        due_date: goal.due_date ?? "",
        folder_id: goal.folder_id ?? "",
        id: goal.id,
        metric_name: goal.metric_name,
        owner_id: goal.owner_id ?? defaultOwnerId,
        project_id: goal.project_id,
        start_date: goal.start_date ?? "",
        target_value: goal.target_value,
        title: goal.title,
        unit: goal.unit,
      });
      return;
    }

    setValues(
      makeDefaultValues({
        currentBoardId,
        currentFolderId,
        currentUserId: defaultOwnerId,
        projectId,
      }),
    );
  }, [currentBoardId, currentFolderId, defaultOwnerId, goal, open, projectId]);

  const filteredBoards = values.folder_id
    ? boards.filter((board) => board.folder_id === values.folder_id)
    : boards;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (readOnly) {
      return;
    }

    if (!values.metric_name.trim()) {
      setLocalError("Defina qual indicador ou resultado essa meta acompanha.");
      return;
    }

    if (values.start_date && values.due_date && values.due_date < values.start_date) {
      setLocalError("O prazo da meta precisa ser igual ou posterior a data inicial.");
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
    if (!goal || !onDelete || readOnly) {
      return;
    }

    setPending(true);

    try {
      await onDelete(goal.id);
    } finally {
      setPending(false);
    }
  }

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-3 backdrop-blur md:items-center md:p-5">
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-[32px] border border-white/10 bg-slate-900 shadow-[0_30px_120px_-45px_rgba(14,165,233,0.6)]">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 md:px-6">
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
              {readOnly ? "Detalhes da meta" : goal ? "Editar meta" : "Nova meta"}
            </p>
            <h3 className="font-mono text-2xl font-semibold text-white">
              {readOnly ? goal?.title ?? "Visualizar meta" : goal ? "Ajustar indicador" : "Definir indicador-chave"}
            </h3>
            <p className="text-sm leading-6 text-slate-400">
              {readOnly
                ? "Visualize escopo, valores e janela da meta sem alterar configuracoes."
                : "Conecte a meta a uma pasta, board e indicador real para saber exatamente o que sera perseguido."}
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
          <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto overflow-x-hidden px-5 py-5 md:px-6">
            <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
              <div className="min-w-0 space-y-4 rounded-[28px] border border-white/10 bg-slate-950/35 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Target size={16} />
                  Resultado esperado
                </div>

                <label className="space-y-2">
                  <span className="text-sm text-slate-300">Titulo da meta</span>
                  <Input
                    onChange={(event) => setValues((state) => ({ ...state, title: event.target.value }))}
                    placeholder="Ex.: Reduzir tempo de entrega do mapeamento"
                    required
                    value={values.title}
                  />
                </label>

                <label className="space-y-2">
                  <span className="text-sm text-slate-300">Indicador acompanhado</span>
                  <Input
                    onChange={(event) =>
                      setValues((state) => ({ ...state, metric_name: event.target.value }))
                    }
                    placeholder="Ex.: SLA medio, cards concluidos, taxa de retrabalho"
                    required
                    value={values.metric_name}
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2">
                    <span className="text-sm text-slate-300">Categoria</span>
                    <Input
                      onChange={(event) =>
                        setValues((state) => ({ ...state, category: event.target.value }))
                      }
                      placeholder="Operacional, Receita, Qualidade..."
                      value={values.category}
                    />
                  </label>
                  <label className="space-y-2">
                    <span className="text-sm text-slate-300">Unidade</span>
                    <Input
                      onChange={(event) => setValues((state) => ({ ...state, unit: event.target.value }))}
                      placeholder="%, dias, cards, R$"
                      value={values.unit}
                    />
                  </label>
                </div>

                <label className="space-y-2">
                  <span className="text-sm text-slate-300">Descricao</span>
                  <Textarea
                    className="min-h-32"
                    onChange={(event) =>
                      setValues((state) => ({ ...state, description: event.target.value }))
                    }
                    placeholder="Explique por que essa meta importa e como sera acompanhada."
                    value={values.description}
                  />
                </label>
              </div>

              <div className="min-w-0 space-y-4 rounded-[28px] border border-white/10 bg-slate-950/35 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <FolderOpen size={16} />
                  Escopo da meta
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2">
                    <span className="text-sm text-slate-300">Pasta</span>
                    <select
                      className="h-12 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none transition focus:border-cyan-400/60"
                      onChange={(event) =>
                        setValues((state) => ({
                          ...state,
                          board_id:
                            boards.find((board) => board.folder_id === event.target.value)?.id ?? "",
                          folder_id: event.target.value,
                        }))
                      }
                      value={values.folder_id}
                    >
                      <option value="">Todas / nivel projeto</option>
                      {folders.map((folder) => (
                        <option key={folder.id} value={folder.id}>
                          {folder.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-2">
                    <span className="text-sm text-slate-300">Board relacionado</span>
                    <select
                      className="h-12 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none transition focus:border-cyan-400/60"
                      onChange={(event) => setValues((state) => ({ ...state, board_id: event.target.value }))}
                      value={values.board_id}
                    >
                      <option value="">Sem board especifico</option>
                      {filteredBoards.map((board) => (
                        <option key={board.id} value={board.id}>
                          {board.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="space-y-2">
                  <span className="text-sm text-slate-300">Responsavel</span>
                  <select
                    className="h-12 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none transition focus:border-cyan-400/60"
                    onChange={(event) => setValues((state) => ({ ...state, owner_id: event.target.value }))}
                    value={values.owner_id}
                  >
                    <option value="">Sem responsavel</option>
                    {members.map((member) => (
                      <option key={member.user.id} value={member.user.id}>
                        {member.user.full_name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="space-y-2">
                  <span className="inline-flex items-center gap-2 text-sm text-slate-300">
                    <Gauge size={14} />
                    Comportamento esperado
                  </span>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {DIRECTION_OPTIONS.map((option) => (
                      <button
                        className={cn(
                          "rounded-2xl border px-4 py-3 text-left text-sm font-semibold transition",
                          option.tone,
                          values.direction === option.value
                            ? "ring-2 ring-white/20"
                            : "opacity-85 hover:opacity-100",
                        )}
                        key={option.value}
                        onClick={() =>
                          setValues((state) => ({ ...state, direction: option.value }))
                        }
                        type="button"
                      >
                        <span className="block">{option.label}</span>
                        <span className="mt-1 block text-xs font-normal opacity-85">
                          {option.description}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
              <div className="min-w-0 space-y-4 rounded-[28px] border border-white/10 bg-slate-950/35 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <BarChart3 size={16} />
                  Valores da meta
                </div>

                <div className="grid gap-4 lg:grid-cols-3">
                  <label className="space-y-2">
                    <span className="text-sm text-slate-300">Valor inicial</span>
                    <Input
                      onChange={(event) =>
                        setValues((state) => ({
                          ...state,
                          baseline_value: Number(event.target.value),
                        }))
                      }
                      step="0.01"
                      type="number"
                      value={values.baseline_value}
                    />
                  </label>
                  <label className="space-y-2">
                    <span className="text-sm text-slate-300">Valor atual</span>
                    <Input
                      onChange={(event) =>
                        setValues((state) => ({
                          ...state,
                          current_value: Number(event.target.value),
                        }))
                      }
                      step="0.01"
                      type="number"
                      value={values.current_value}
                    />
                  </label>
                  <label className="space-y-2">
                    <span className="text-sm text-slate-300">Valor alvo</span>
                    <Input
                      onChange={(event) =>
                        setValues((state) => ({
                          ...state,
                          target_value: Number(event.target.value),
                        }))
                      }
                      required
                      step="0.01"
                      type="number"
                      value={values.target_value}
                    />
                  </label>
                </div>
              </div>

              <div className="min-w-0 space-y-4 rounded-[28px] border border-white/10 bg-slate-950/35 p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <CalendarRange size={16} />
                  Janela de acompanhamento
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <DatePicker
                    align="start"
                    label="Inicio da meta"
                    onChange={(value) => setValues((state) => ({ ...state, start_date: value }))}
                    placeholder="Quando comeca a medicao?"
                    value={values.start_date}
                  />
                  <DatePicker
                    align="end"
                    label="Prazo da meta"
                    onChange={(value) => setValues((state) => ({ ...state, due_date: value }))}
                    placeholder="Quando queremos atingir o alvo?"
                    value={values.due_date}
                  />
                </div>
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
              {goal && onDelete && !readOnly ? (
                <Button className="gap-2" disabled={pending} onClick={handleDelete} variant="danger">
                  {pending ? <Spinner /> : <Trash2 size={16} />}
                  Excluir meta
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
                  Salvar meta
                </Button>
              ) : null}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
