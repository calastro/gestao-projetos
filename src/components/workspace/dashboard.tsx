"use client";

import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarRange,
  CheckCircle2,
  Layers3,
  RotateCcw,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardShell } from "@/components/ui/card-shell";
import { currencyCompact, formatDate, getDueState, isDoneList, percent } from "@/lib/utils";
import type { Card, Goal, PortfolioSnapshot, ProjectOverview } from "@/types/app";

type DashboardProps = {
  activeProject: ProjectOverview | null;
  portfolio: PortfolioSnapshot;
};

type DashboardSectionId = "focus" | "goals" | "status" | "widgets" | "workload";

type DashboardSectionConfig = {
  id: DashboardSectionId;
  label: string;
  visible: boolean;
};

const DASHBOARD_LAYOUT_KEY = "pulse-projects-dashboard-layout-v1";

const DEFAULT_LAYOUT: DashboardSectionConfig[] = [
  { id: "widgets", label: "Indicadores rapidos", visible: true },
  { id: "status", label: "Tarefas por status", visible: true },
  { id: "workload", label: "Carga por responsavel", visible: true },
  { id: "focus", label: "Projeto em foco", visible: true },
  { id: "goals", label: "Painel de metas", visible: true },
];

function isOverdue(card: Card) {
  return getDueState(card.due_date, card.completed_at) === "overdue";
}

function isUpcoming(card: Card) {
  return getDueState(card.due_date, card.completed_at) === "upcoming";
}

function loadStoredLayout() {
  if (typeof window === "undefined") {
    return DEFAULT_LAYOUT;
  }

  try {
    const raw = window.localStorage.getItem(DASHBOARD_LAYOUT_KEY);

    if (!raw) {
      return DEFAULT_LAYOUT;
    }

    const parsed = JSON.parse(raw) as DashboardSectionConfig[];
    const validIds = new Set(DEFAULT_LAYOUT.map((item) => item.id));
    const sanitized = parsed.filter((item) => validIds.has(item.id));

    if (sanitized.length !== DEFAULT_LAYOUT.length) {
      return DEFAULT_LAYOUT;
    }

    return sanitized;
  } catch {
    return DEFAULT_LAYOUT;
  }
}

function moveLayoutItem(layout: DashboardSectionConfig[], id: DashboardSectionId, direction: "down" | "up") {
  const index = layout.findIndex((item) => item.id === id);

  if (index < 0) {
    return layout;
  }

  const targetIndex = direction === "up" ? index - 1 : index + 1;

  if (targetIndex < 0 || targetIndex >= layout.length) {
    return layout;
  }

  const next = [...layout];
  const [item] = next.splice(index, 1);
  next.splice(targetIndex, 0, item);

  return next;
}

export function Dashboard({ activeProject, portfolio }: DashboardProps) {
  const [layout, setLayout] = useState<DashboardSectionConfig[]>(() => loadStoredLayout());
  const [customizeOpen, setCustomizeOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(DASHBOARD_LAYOUT_KEY, JSON.stringify(layout));
  }, [layout]);

  const activeProjectIds = portfolio.projects
    .filter((project) => project.status === "active")
    .map((project) => project.id);
  const activeCards = portfolio.cards.filter((card) => activeProjectIds.includes(card.project_id));
  const overdueCards = activeCards.filter(isOverdue);
  const upcomingCards = activeCards.filter(isUpcoming);
  const finishedCards = activeCards.filter((card) => {
    const list = portfolio.lists.find((item) => item.id === card.list_id);
    return card.completed_at || (list ? isDoneList(list.name) : false);
  });

  const widgetItems = [
    {
      icon: Layers3,
      label: "Projetos ativos",
      value: String(activeProjectIds.length),
    },
    {
      icon: CheckCircle2,
      label: "Tarefas concluidas",
      value: String(finishedCards.length),
    },
    {
      icon: AlertTriangle,
      label: "Atrasadas",
      value: String(overdueCards.length),
    },
    {
      icon: CalendarRange,
      label: "Vencem em 7 dias",
      value: String(upcomingCards.length),
    },
  ];

  const workload = useMemo(() => {
    const memberMap = new Map<string, { name: string; tasks: number }>();

    for (const member of portfolio.members) {
      if (memberMap.has(member.user.id)) {
        continue;
      }

      memberMap.set(member.user.id, {
        name: member.user.full_name.split(" ")[0] ?? member.user.full_name,
        tasks: activeCards.filter((card) => card.assignee_id === member.user.id).length,
      });
    }

    return [...memberMap.values()];
  }, [activeCards, portfolio.members]);

  const statusBreakdown = useMemo(() => {
    const statusMap = new Map<string, { color: string; name: string; value: number }>();

    for (const list of portfolio.lists) {
      const current = statusMap.get(list.name);
      const cardCount = activeCards.filter((card) => card.list_id === list.id).length;

      if (current) {
        current.value += cardCount;
        continue;
      }

      statusMap.set(list.name, {
        color: list.color,
        name: list.name,
        value: cardCount,
      });
    }

    return [...statusMap.values()].filter((item) => item.value > 0);
  }, [activeCards, portfolio.lists]);

  const selectedProjectCards = activeProject
    ? activeCards.filter((card) => card.project_id === activeProject.id)
    : [];
  const selectedProjectFolders = activeProject
    ? portfolio.folders.filter((folder) => folder.project_id === activeProject.id)
    : [];
  const selectedProjectGoals = activeProject
    ? portfolio.goals
        .filter((goal) => goal.project_id === activeProject.id)
        .sort((left, right) => {
          const leftValue = left.due_date ?? left.start_date ?? left.created_at;
          const rightValue = right.due_date ?? right.start_date ?? right.created_at;
          return new Date(leftValue).getTime() - new Date(rightValue).getTime();
        })
    : [];

  const selectedProgress = selectedProjectCards.length
    ? Math.round((selectedProjectCards.filter((card) => card.completed_at).length / selectedProjectCards.length) * 100)
    : 0;

  const sections = {
    focus: {
      className: "xl:col-span-4",
      render: (
        <CardShell>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
                Projeto em foco
              </p>
              <h3 className="mt-2 text-xl font-semibold text-white">
                {activeProject?.name ?? "Selecione um projeto"}
              </h3>
            </div>
            <Badge>{selectedProgress}%</Badge>
          </div>

          <div className="mt-5 h-48">
            <ResponsiveContainer height="100%" width="100%">
              <PieChart>
                <Pie
                  data={[
                    { name: "Concluido", value: selectedProgress || 0 },
                    { name: "Restante", value: Math.max(0, 100 - selectedProgress) },
                  ]}
                  dataKey="value"
                  innerRadius={50}
                  outerRadius={72}
                >
                  <Cell fill="#22d3ee" />
                  <Cell fill="#1e293b" />
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="grid gap-3 text-sm text-slate-300">
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <span>Cards no projeto</span>
              <strong className="text-white">{selectedProjectCards.length}</strong>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <span>Membros</span>
              <strong className="text-white">{activeProject?.members.length ?? 0}</strong>
            </div>
            <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <span>Pastas</span>
              <strong className="text-white">{selectedProjectFolders.length}</strong>
            </div>
          </div>
        </CardShell>
      ),
    },
    goals: {
      className: "xl:col-span-8",
      render: (
        <CardShell>
          <div className="flex items-center justify-between">
            <div>
              <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
                <Target size={14} />
                Painel de metas
              </p>
              <h3 className="mt-2 text-xl font-semibold text-white">Indicadores principais</h3>
            </div>
            <Badge>{selectedProjectGoals.length}</Badge>
          </div>

          <div className="mt-5 space-y-3">
            {selectedProjectGoals.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 px-4 py-5 text-sm text-slate-400">
                Cadastre metas para acompanhar progresso percentual, valor atual e prazo.
              </div>
            ) : (
              selectedProjectGoals.map((goal: Goal) => {
                const goalProgress = percent(goal.current_value, goal.target_value);

                return (
                  <div className="rounded-[24px] border border-white/10 bg-white/5 p-4" key={goal.id}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-white">{goal.title}</p>
                        <p className="mt-1 text-sm text-slate-400">
                          {goal.metric_name} · {goal.category}
                        </p>
                      </div>
                      <Badge>{goalProgress}%</Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-400">
                      {goal.folder_id ? (
                        <Badge>
                          Pasta:{" "}
                          {selectedProjectFolders.find((folder) => folder.id === goal.folder_id)?.name ?? "N/D"}
                        </Badge>
                      ) : null}
                      {goal.board_id ? (
                        <Badge>
                          Board:{" "}
                          {activeProject?.boards.find((board) => board.id === goal.board_id)?.name ?? "N/D"}
                        </Badge>
                      ) : null}
                      <Badge>
                        {goal.direction === "increase"
                          ? "Aumentar"
                          : goal.direction === "decrease"
                            ? "Reduzir"
                            : "Manter"}
                      </Badge>
                    </div>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-cyan-400" style={{ width: `${goalProgress}%` }} />
                    </div>
                    <p className="mt-3 text-sm text-slate-300">
                      Baseline {currencyCompact(goal.baseline_value)} · Atual {currencyCompact(goal.current_value)} · Alvo{" "}
                      {currencyCompact(goal.target_value)} {goal.unit}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Inicio {formatDate(goal.start_date, "dd/MM")} · Prazo {formatDate(goal.due_date, "dd/MM")}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </CardShell>
      ),
    },
    status: {
      className: "xl:col-span-6",
      render: (
        <CardShell>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
                Tarefas por status
              </p>
              <h3 className="mt-2 text-xl font-semibold text-white">Distribuicao operacional</h3>
            </div>
            <Badge>{activeCards.length} cards</Badge>
          </div>

          {statusBreakdown.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-400">
              Assim que houver cards em andamento, a distribuicao por status aparece aqui.
            </div>
          ) : (
            <>
              <div className="mt-6 h-64">
                <ResponsiveContainer height="100%" width="100%">
                  <PieChart>
                    <Pie data={statusBreakdown} dataKey="value" innerRadius={60} outerRadius={90} paddingAngle={4}>
                      {statusBreakdown.map((entry) => (
                        <Cell fill={entry.color} key={entry.name} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {statusBreakdown.map((item) => (
                  <Badge className="gap-2" key={item.name}>
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.name}: {item.value}
                  </Badge>
                ))}
              </div>
            </>
          )}
        </CardShell>
      ),
    },
    widgets: {
      className: "xl:col-span-12",
      render: (
        <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
          {widgetItems.map(({ icon: Icon, label, value }) => (
            <CardShell key={label}>
              <div className="flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-400/12 text-cyan-200">
                  <Icon size={18} />
                </div>
                <Badge>Live</Badge>
              </div>
              <p className="mt-5 text-3xl font-semibold text-white">{value}</p>
              <p className="mt-2 text-sm text-slate-400">{label}</p>
            </CardShell>
          ))}
        </div>
      ),
    },
    workload: {
      className: "xl:col-span-6",
      render: (
        <CardShell>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
                Carga por responsavel
              </p>
              <h3 className="mt-2 text-xl font-semibold text-white">Distribuicao de ownership</h3>
            </div>
            <Badge>{workload.length} pessoas</Badge>
          </div>

          <div className="mt-6 h-64">
            <ResponsiveContainer height="100%" width="100%">
              <BarChart data={workload}>
                <XAxis dataKey="name" stroke="#94a3b8" tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" tickLine={false} axisLine={false} />
                <Tooltip />
                <Bar dataKey="tasks" fill="#22d3ee" radius={[10, 10, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardShell>
      ),
    },
  } satisfies Record<
    DashboardSectionId,
    {
      className: string;
      render: ReactNode;
    }
  >;

  const visibleSections = layout.filter((item) => item.visible);

  return (
    <section className="space-y-4">
      <CardShell className="rounded-[28px] p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
              <SlidersHorizontal size={14} />
              Dashboard configuravel
            </p>
            <h3 className="mt-2 text-xl font-semibold text-white">Monte o painel do seu jeito</h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
              Mostre, oculte e reordene os blocos. O layout fica salvo neste navegador para as proximas sessoes.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setCustomizeOpen((state) => !state)} variant={customizeOpen ? "primary" : "outline"}>
              {customizeOpen ? "Fechar organizacao" : "Organizar dashboard"}
            </Button>
            <Button onClick={() => setLayout(DEFAULT_LAYOUT)} variant="secondary">
              <RotateCcw size={15} />
            </Button>
          </div>
        </div>

        {customizeOpen ? (
          <div className="mt-4 grid gap-3 lg:grid-cols-2">
            {layout.map((item, index) => (
              <div className="flex flex-col gap-3 rounded-[24px] border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between" key={item.id}>
                <div>
                  <p className="font-semibold text-white">{item.label}</p>
                  <p className="mt-1 text-sm text-slate-400">
                    {item.visible ? "Visivel no dashboard" : "Oculto do dashboard"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={index === 0}
                    onClick={() => setLayout((state) => moveLayoutItem(state, item.id, "up"))}
                    variant="outline"
                  >
                    <ArrowUp size={15} />
                  </Button>
                  <Button
                    disabled={index === layout.length - 1}
                    onClick={() => setLayout((state) => moveLayoutItem(state, item.id, "down"))}
                    variant="outline"
                  >
                    <ArrowDown size={15} />
                  </Button>
                  <Button
                    onClick={() =>
                      setLayout((state) =>
                        state.map((entry) =>
                          entry.id === item.id
                            ? {
                                ...entry,
                                visible:
                                  entry.visible && state.filter((section) => section.visible).length === 1
                                    ? true
                                    : !entry.visible,
                              }
                            : entry,
                        ),
                      )
                    }
                    variant={item.visible ? "secondary" : "primary"}
                  >
                    {item.visible ? "Ocultar" : "Mostrar"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </CardShell>

      <section className="grid gap-4 xl:grid-cols-12">
        {visibleSections.map((item) => (
          <div className={sections[item.id].className} key={item.id}>
            {sections[item.id].render}
          </div>
        ))}
      </section>
    </section>
  );
}
