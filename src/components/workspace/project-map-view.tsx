"use client";

import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  MiniMap,
  Panel,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";
import { FolderTree, LayoutTemplate, Milestone, Radar } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo } from "react";

import { Badge } from "@/components/ui/badge";
import { CardShell } from "@/components/ui/card-shell";
import { percent } from "@/lib/utils";
import type { Board, Card, Goal, Project, ProjectFolder } from "@/types/app";

type ProjectMapViewProps = {
  boards: Board[];
  cards: Card[];
  folders: ProjectFolder[];
  goals: Goal[];
  onEditGoal: (goal: Goal) => void;
  onSelectBoard: (boardId: string) => void;
  project: Project | null;
};

type FlowNodeData = {
  id: string;
  kind: "board" | "folder" | "goal" | "project";
  label: ReactNode;
};

export function ProjectMapView({
  boards,
  cards,
  folders,
  goals,
  onEditGoal,
  onSelectBoard,
  project,
}: ProjectMapViewProps) {
  const { edges, nodes } = useMemo(() => {
    const flowNodes: Node<FlowNodeData>[] = [];
    const flowEdges: Edge[] = [];
    const rootId = `project:${project?.id ?? "root"}`;

    flowNodes.push({
      data: {
        id: rootId,
        kind: "project",
        label: (
          <div className="space-y-2">
            <p className="text-xs font-semibold tracking-[0.16em] text-cyan-100 uppercase">Projeto</p>
            <p className="text-lg font-semibold text-white">{project?.name ?? "Projeto ativo"}</p>
            <p className="text-sm text-slate-300">{folders.length} pastas · {boards.length} boards</p>
          </div>
        ),
      },
      id: rootId,
      position: { x: 40, y: 160 },
      selectable: false,
      style: {
        background: "rgba(34, 211, 238, 0.16)",
        border: "1px solid rgba(34, 211, 238, 0.3)",
        borderRadius: 28,
        color: "#e0f2fe",
        padding: 18,
        width: 230,
      },
      type: "default",
    });

    folders.forEach((folder, folderIndex) => {
      const folderBoards = boards.filter((board) => board.folder_id === folder.id);
      const folderGoals = goals.filter((goal) => goal.folder_id === folder.id && !goal.board_id);
      const folderNodeId = `folder:${folder.id}`;
      const topOffset = folderIndex * 240;

      flowNodes.push({
        data: {
          id: folderNodeId,
          kind: "folder",
          label: (
            <div className="space-y-2">
              <p className="text-xs font-semibold tracking-[0.16em] text-slate-300 uppercase">Pasta</p>
              <p className="text-base font-semibold text-white">{folder.name}</p>
              <p className="text-sm text-slate-400">{folderBoards.length} boards ligados</p>
            </div>
          ),
        },
        id: folderNodeId,
        position: { x: 320, y: 60 + topOffset },
        selectable: false,
        style: {
          background: `${folder.color}22`,
          border: `1px solid ${folder.color}55`,
          borderRadius: 26,
          color: "#e2e8f0",
          padding: 16,
          width: 220,
        },
        type: "default",
      });

      flowEdges.push({
        animated: true,
        id: `edge:${rootId}:${folderNodeId}`,
        markerEnd: { type: MarkerType.ArrowClosed },
        source: rootId,
        style: {
          stroke: folder.color,
          strokeWidth: 1.5,
        },
        target: folderNodeId,
      });

      folderBoards.forEach((board, boardIndex) => {
        const boardCards = cards.filter((card) => card.board_id === board.id);
        const boardGoals = goals.filter((goal) => goal.board_id === board.id);
        const boardNodeId = `board:${board.id}`;

        flowNodes.push({
          data: {
            id: boardNodeId,
            kind: "board",
            label: (
              <button className="w-full text-left" onClick={() => onSelectBoard(board.id)} type="button">
                <p className="text-xs font-semibold tracking-[0.16em] text-slate-300 uppercase">Board</p>
                <p className="mt-2 text-base font-semibold text-white">{board.name}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {boardCards.length} cards · {boardGoals.length} metas
                </p>
              </button>
            ),
          },
          id: boardNodeId,
          position: { x: 620, y: 40 + topOffset + boardIndex * 132 },
          selectable: false,
          style: {
            background: "rgba(15, 23, 42, 0.9)",
            border: "1px solid rgba(148, 163, 184, 0.24)",
            borderRadius: 24,
            color: "#e2e8f0",
            padding: 16,
            width: 230,
          },
          type: "default",
        });

        flowEdges.push({
          id: `edge:${folderNodeId}:${boardNodeId}`,
          markerEnd: { type: MarkerType.ArrowClosed },
          source: folderNodeId,
          style: {
            stroke: "rgba(148, 163, 184, 0.4)",
            strokeWidth: 1.3,
          },
          target: boardNodeId,
        });

        boardGoals.forEach((goal, goalIndex) => {
          const goalNodeId = `goal:${goal.id}`;

          flowNodes.push({
            data: {
              id: goalNodeId,
              kind: "goal",
              label: (
                <button className="w-full text-left" onClick={() => onEditGoal(goal)} type="button">
                  <p className="text-xs font-semibold tracking-[0.16em] text-slate-300 uppercase">Meta</p>
                  <p className="mt-2 text-base font-semibold text-white">{goal.title}</p>
                  <p className="mt-1 text-sm text-slate-400">{goal.metric_name || goal.category}</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-cyan-400"
                      style={{ width: `${percent(goal.current_value, goal.target_value)}%` }}
                    />
                  </div>
                </button>
              ),
            },
            id: goalNodeId,
            position: { x: 930, y: 30 + topOffset + boardIndex * 132 + goalIndex * 108 },
            selectable: false,
            style: {
              background: "rgba(139, 92, 246, 0.18)",
              border: "1px solid rgba(167, 139, 250, 0.4)",
              borderRadius: 24,
              color: "#ede9fe",
              padding: 16,
              width: 250,
            },
            type: "default",
          });

          flowEdges.push({
            id: `edge:${boardNodeId}:${goalNodeId}`,
            markerEnd: { type: MarkerType.ArrowClosed },
            source: boardNodeId,
            style: {
              stroke: "rgba(167, 139, 250, 0.55)",
              strokeWidth: 1.2,
            },
            target: goalNodeId,
          });
        });
      });

      folderGoals.forEach((goal, goalIndex) => {
        const goalNodeId = `goal:${goal.id}`;

        flowNodes.push({
          data: {
            id: goalNodeId,
            kind: "goal",
            label: (
              <button className="w-full text-left" onClick={() => onEditGoal(goal)} type="button">
                <p className="text-xs font-semibold tracking-[0.16em] text-slate-300 uppercase">Meta</p>
                <p className="mt-2 text-base font-semibold text-white">{goal.title}</p>
                <p className="mt-1 text-sm text-slate-400">{goal.metric_name || goal.category}</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-cyan-400"
                    style={{ width: `${percent(goal.current_value, goal.target_value)}%` }}
                  />
                </div>
              </button>
            ),
          },
          id: goalNodeId,
          position: { x: 930, y: 40 + topOffset + goalIndex * 108 },
          selectable: false,
          style: {
            background: "rgba(14, 165, 233, 0.18)",
            border: "1px solid rgba(34, 211, 238, 0.35)",
            borderRadius: 24,
            color: "#ecfeff",
            padding: 16,
            width: 250,
          },
          type: "default",
        });

        flowEdges.push({
          id: `edge:${folderNodeId}:${goalNodeId}`,
          markerEnd: { type: MarkerType.ArrowClosed },
          source: folderNodeId,
          style: {
            stroke: "rgba(34, 211, 238, 0.45)",
            strokeWidth: 1.2,
          },
          target: goalNodeId,
        });
      });
    });

    const projectGoals = goals.filter((goal) => !goal.folder_id && !goal.board_id);
    projectGoals.forEach((goal, index) => {
      const goalNodeId = `goal:${goal.id}`;

      flowNodes.push({
        data: {
          id: goalNodeId,
          kind: "goal",
          label: (
            <button className="w-full text-left" onClick={() => onEditGoal(goal)} type="button">
              <p className="text-xs font-semibold tracking-[0.16em] text-slate-300 uppercase">Meta</p>
              <p className="mt-2 text-base font-semibold text-white">{goal.title}</p>
              <p className="mt-1 text-sm text-slate-400">Nivel projeto</p>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-cyan-400"
                  style={{ width: `${percent(goal.current_value, goal.target_value)}%` }}
                />
              </div>
            </button>
          ),
        },
        id: goalNodeId,
        position: { x: 620, y: 320 + folders.length * 210 + index * 112 },
        selectable: false,
        style: {
          background: "rgba(6, 182, 212, 0.16)",
          border: "1px solid rgba(103, 232, 249, 0.35)",
          borderRadius: 24,
          color: "#ecfeff",
          padding: 16,
          width: 250,
        },
        type: "default",
      });

      flowEdges.push({
        id: `edge:${rootId}:${goalNodeId}`,
        markerEnd: { type: MarkerType.ArrowClosed },
        source: rootId,
        style: {
          stroke: "rgba(103, 232, 249, 0.45)",
          strokeWidth: 1.2,
        },
        target: goalNodeId,
      });
    });

    return {
      edges: flowEdges,
      nodes: flowNodes,
    };
  }, [boards, cards, folders, goals, onEditGoal, onSelectBoard, project]);

  return (
    <CardShell className="overflow-hidden rounded-[30px] p-0">
      <div className="border-b border-white/10 px-5 py-5 md:px-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
              <Radar size={14} />
              Mapa estrutural
            </p>
            <h3 className="mt-2 text-2xl font-semibold text-white">Visao relacional do projeto</h3>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
              Veja como pastas, boards e metas se conectam para entender escopo, ownership e
              pontos de acompanhamento.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge>{folders.length} pastas</Badge>
            <Badge>{boards.length} boards</Badge>
            <Badge>{goals.length} metas</Badge>
          </div>
        </div>
      </div>

      <div className="h-[720px] bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.09),transparent_35%),linear-gradient(180deg,rgba(2,6,23,0.4),rgba(2,6,23,0.85))]">
        <ReactFlow
          edges={edges}
          elementsSelectable={false}
          fitView
          nodes={nodes}
          nodesConnectable={false}
          nodesDraggable={false}
          panOnDrag
          proOptions={{ hideAttribution: true }}
          zoomOnDoubleClick={false}
        >
          <MiniMap
            className="!rounded-3xl !border !border-white/10 !bg-slate-950/80"
            maskColor="rgba(2, 6, 23, 0.35)"
            nodeColor={(node) => {
              if (node.id.startsWith("folder:")) {
                return "#38bdf8";
              }

              if (node.id.startsWith("goal:")) {
                return "#8b5cf6";
              }

              if (node.id.startsWith("board:")) {
                return "#1e293b";
              }

              return "#22d3ee";
            }}
          />
          <Controls className="!border !border-white/10 !bg-slate-950/80" showInteractive={false} />
          <Background color="rgba(148, 163, 184, 0.18)" gap={20} size={1} variant={BackgroundVariant.Dots} />
          <Panel className="max-w-sm rounded-[24px] border border-white/10 bg-slate-950/85 p-4 text-sm text-slate-300" position="top-right">
            <p className="inline-flex items-center gap-2 font-semibold text-white">
              <FolderTree size={15} />
              Como ler o mapa
            </p>
            <div className="mt-3 space-y-2">
              <p>Pastas representam os grandes contextos de trabalho.</p>
              <p>Boards agrupam a execucao do dia a dia e podem ser clicados para abrir o kanban.</p>
              <p>Metas mostram o indicador a ser perseguido e podem ser abertas para ajuste.</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge className="gap-2">
                <FolderTree size={12} />
                Pasta
              </Badge>
              <Badge className="gap-2">
                <LayoutTemplate size={12} />
                Board
              </Badge>
              <Badge className="gap-2">
                <Milestone size={12} />
                Meta
              </Badge>
            </div>
          </Panel>
        </ReactFlow>
      </div>
    </CardShell>
  );
}
