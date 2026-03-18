"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarRange, CheckSquare2, KanbanSquare, Network, Plus, Route, ShieldCheck, Sparkles, Target, Trash2 } from "lucide-react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Dashboard } from "@/components/workspace/dashboard";
import { GoalDialog } from "@/components/workspace/goal-dialog";
import { ProjectAccessDialog } from "@/components/workspace/project-access-dialog";
import { ProjectSidebar } from "@/components/workspace/project-sidebar";
import { TaskDialog } from "@/components/workspace/task-dialog";
import { WorkspaceAccessDialog } from "@/components/workspace/workspace-access-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CardShell } from "@/components/ui/card-shell";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useRealtimeProject } from "@/hooks/use-realtime-project";
import { formatDate } from "@/lib/utils";
import { signOut, ensureProfile } from "@/services/auth-service";
import {
  createProjectFolder,
  createProject,
  createWorkspace,
  deleteCard,
  deleteGoal,
  deleteProject,
  deriveCompletedAt,
  fetchPortfolio,
  fetchProjects,
  fetchWorkspaces,
  fetchWorkspace,
  moveCard,
  addProjectMember,
  addWorkspaceMemberByEmail,
  removeProjectMember,
  removeWorkspaceMember,
  saveCard,
  saveGoal,
  toggleChecklistItem,
  updateProjectMemberRole,
  updateWorkspaceMemberRole,
} from "@/services/workspace-service";
import { useWorkspaceStore } from "@/stores/workspace-store";
import type {
  Card,
  FolderFormValues,
  Goal,
  GoalFormValues,
  MemberRole,
  ProjectFormValues,
  WorkspaceFormValues,
  WorkspaceSnapshot,
} from "@/types/app";

const PROJECT_COLOR_PALETTE = [
  { label: "Ciano", value: "#22d3ee" },
  { label: "Azul", value: "#3b82f6" },
  { label: "Violeta", value: "#8b5cf6" },
  { label: "Rosa", value: "#ec4899" },
  { label: "Laranja", value: "#f97316" },
  { label: "Verde", value: "#22c55e" },
  { label: "Lima", value: "#84cc16" },
  { label: "Ambar", value: "#f59e0b" },
];

const defaultProjectValues: ProjectFormValues = {
  color: "#22d3ee",
  description: "",
  name: "",
};

const defaultWorkspaceValues: WorkspaceFormValues = {
  color: "#22d3ee",
  description: "",
  name: "",
};

const ROLE_LABELS: Record<MemberRole, string> = {
  admin: "Admin",
  member: "Editar",
  owner: "Owner",
  viewer: "Visualizar",
};

const defaultFolderValues = (projectId = ""): FolderFormValues => ({
  color: "#3b82f6",
  description: "",
  name: "",
  project_id: projectId,
});

const KanbanBoard = dynamic(
  () => import("@/components/workspace/kanban-board").then((module) => module.KanbanBoard),
  {
    loading: () => (
      <CardShell className="rounded-[32px] p-8 text-center text-sm text-slate-400">
        Carregando board...
      </CardShell>
    ),
    ssr: false,
  },
);

const CalendarView = dynamic(
  () => import("@/components/workspace/calendar-view").then((module) => module.CalendarView),
  {
    loading: () => (
      <CardShell className="rounded-[32px] p-8 text-center text-sm text-slate-400">
        Carregando calendario...
      </CardShell>
    ),
    ssr: false,
  },
);

const GanttView = dynamic(
  () => import("@/components/workspace/gantt-view").then((module) => module.GanttView),
  {
    loading: () => (
      <CardShell className="rounded-[32px] p-8 text-center text-sm text-slate-400">
        Carregando timeline...
      </CardShell>
    ),
    ssr: false,
  },
);

const ProjectMapView = dynamic(
  () => import("@/components/workspace/project-map-view").then((module) => module.ProjectMapView),
  {
    loading: () => (
      <CardShell className="rounded-[32px] p-8 text-center text-sm text-slate-400">
        Carregando mapa do projeto...
      </CardShell>
    ),
    ssr: false,
  },
);

const ChecklistView = dynamic(
  () => import("@/components/workspace/checklist-view").then((module) => module.ChecklistView),
  {
    loading: () => (
      <CardShell className="rounded-[32px] p-8 text-center text-sm text-slate-400">
        Carregando checklists...
      </CardShell>
    ),
    ssr: false,
  },
);

const WORKSPACE_VIEWS = [
  { icon: KanbanSquare, id: "board", label: "Board" },
  { icon: CheckSquare2, id: "checklist", label: "Checklist" },
  { icon: CalendarRange, id: "calendar", label: "Calendario" },
  { icon: Route, id: "timeline", label: "Timeline" },
  { icon: Network, id: "map", label: "Mapa" },
] as const;

type WorkspaceView = (typeof WORKSPACE_VIEWS)[number]["id"];

export function WorkspaceShell() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { error, loading, user } = useAuth();
  const {
    activeBoardId,
    activeProjectId,
    activeWorkspaceId,
    filters,
    resetFilters,
    setActiveBoardId,
    setActiveProjectId,
    setActiveWorkspaceId,
    setFilter,
  } = useWorkspaceStore();
  const [workspaceCreateDialogOpen, setWorkspaceCreateDialogOpen] = useState(false);
  const [workspaceAccessDialogOpen, setWorkspaceAccessDialogOpen] = useState(false);
  const [projectAccessDialogOpen, setProjectAccessDialogOpen] = useState(false);
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [taskDialogOpen, setTaskDialogOpen] = useState(false);
  const [goalDialogOpen, setGoalDialogOpen] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>("board");
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [deleteProjectDialogOpen, setDeleteProjectDialogOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Card | null>(null);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [seedListId, setSeedListId] = useState("");
  const [workspaceValues, setWorkspaceValues] = useState<WorkspaceFormValues>(defaultWorkspaceValues);
  const [projectValues, setProjectValues] = useState<ProjectFormValues>(defaultProjectValues);
  const [folderValues, setFolderValues] = useState<FolderFormValues>(defaultFolderValues());
  const [workspacePending, setWorkspacePending] = useState(false);
  const [projectPending, setProjectPending] = useState(false);
  const [folderPending, setFolderPending] = useState(false);
  const [projectDeleteConfirmation, setProjectDeleteConfirmation] = useState("");
  const [projectDeletePending, setProjectDeletePending] = useState(false);

  const profileQuery = useQuery({
    enabled: Boolean(user),
    queryFn: () => ensureProfile(user!),
    queryKey: ["profile", user?.id],
  });

  const projectsQuery = useQuery({
    enabled: Boolean(user),
    queryFn: fetchProjects,
    queryKey: ["projects"],
  });

  const workspacesQuery = useQuery({
    enabled: Boolean(user),
    queryFn: fetchWorkspaces,
    queryKey: ["workspaces"],
  });

  const portfolioQuery = useQuery({
    enabled: Boolean(user),
    queryFn: fetchPortfolio,
    queryKey: ["portfolio"],
  });

  const workspaceQuery = useQuery({
    enabled: Boolean(activeProjectId),
    queryFn: () => fetchWorkspace(activeProjectId),
    queryKey: ["workspace", activeProjectId],
  });

  useRealtimeProject(activeProjectId);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/");
    }
  }, [loading, router, user]);

  useEffect(() => {
    if (!workspacesQuery.data?.length || activeWorkspaceId) {
      return;
    }

    setActiveWorkspaceId(workspacesQuery.data[0].id);
  }, [activeWorkspaceId, setActiveWorkspaceId, workspacesQuery.data]);

  useEffect(() => {
    if (!projectsQuery.data?.length || !activeWorkspaceId) {
      return;
    }

    const workspaceProjects = projectsQuery.data.filter((project) => project.workspace_id === activeWorkspaceId);

    if (workspaceProjects.length === 0) {
      if (activeProjectId) {
        setActiveProjectId("");
      }
      return;
    }

    if (!activeProjectId || !workspaceProjects.some((project) => project.id === activeProjectId)) {
      setActiveProjectId(workspaceProjects[0].id);
    }
  }, [activeProjectId, activeWorkspaceId, projectsQuery.data, setActiveProjectId]);

  useEffect(() => {
    if (!workspaceQuery.data?.boards.length || activeBoardId) {
      return;
    }

    setActiveBoardId(workspaceQuery.data.boards[0].id);
  }, [activeBoardId, setActiveBoardId, workspaceQuery.data]);

  const workspaces = workspacesQuery.data ?? [];
  const projects = projectsQuery.data ?? [];
  const activeWorkspace = workspaces.find((workspace) => workspace.id === activeWorkspaceId) ?? null;
  const workspaceProjects = activeWorkspaceId
    ? projects.filter((project) => project.workspace_id === activeWorkspaceId)
    : [];
  const activeProject = workspaceProjects.find((project) => project.id === activeProjectId) ?? null;
  const currentWorkspaceRole =
    activeWorkspace?.members.find((member) => member.user.id === user?.id)?.role ??
    (activeWorkspace?.owner_id === user?.id ? "owner" : null);
  const currentProjectRole =
    activeProject?.members.find((member) => member.user.id === user?.id)?.role ??
    (activeProject?.owner_id === user?.id ? "owner" : null);
  const workspaceCanWrite = currentWorkspaceRole !== null && currentWorkspaceRole !== "viewer";
  const workspaceCanManage = currentWorkspaceRole === "owner" || currentWorkspaceRole === "admin";
  const projectCanWrite = currentProjectRole !== null && currentProjectRole !== "viewer";
  const projectCanManage = currentProjectRole === "owner" || currentProjectRole === "admin";
  const workspace = workspaceQuery.data;
  const folders = workspace?.folders ?? [];
  const board = workspace?.boards.find((item) => item.id === activeBoardId) ?? workspace?.boards[0] ?? null;
  const activeFolder = folders.find((folder) => folder.id === board?.folder_id) ?? null;
  const lists = board ? (workspace?.lists ?? []).filter((item) => item.board_id === board.id) : [];
  const projectCards = workspace?.cards ?? [];
  const projectGoals = workspace?.goals ?? [];
  const cards = board
    ? [...projectCards]
        .filter((item) => item.board_id === board.id)
        .sort((left, right) => left.position - right.position)
    : [];
  const scopedPortfolio = portfolioQuery.data
    ? {
        ...portfolioQuery.data,
        cards: portfolioQuery.data.cards.filter((card) => workspaceProjects.some((project) => project.id === card.project_id)),
        folders: portfolioQuery.data.folders.filter((folder) =>
          workspaceProjects.some((project) => project.id === folder.project_id),
        ),
        goals: portfolioQuery.data.goals.filter((goal) =>
          workspaceProjects.some((project) => project.id === goal.project_id),
        ),
        lists: portfolioQuery.data.lists.filter((list) =>
          workspaceProjects.some((project) => project.id === list.project_id),
        ),
        members: portfolioQuery.data.members.filter((member) =>
          workspaceProjects.some((project) => project.id === member.project_id),
        ),
        projects: workspaceProjects,
        workspaces: activeWorkspace ? [activeWorkspace] : [],
      }
    : null;

  function updateWorkspaceCache(updater: (snapshot: WorkspaceSnapshot) => WorkspaceSnapshot) {
    if (!activeProjectId) {
      return;
    }

    queryClient.setQueryData<WorkspaceSnapshot | undefined>(["workspace", activeProjectId], (current) =>
      current ? updater(current) : current,
    );
  }

  async function handleCreateProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !activeWorkspaceId) {
      toast.error("Crie ou selecione um workspace antes de abrir projetos.");
      return;
    }

    if (!workspaceCanWrite) {
      toast.error("Seu papel neste workspace nao permite criar projetos.");
      return;
    }

    setProjectPending(true);

    try {
      const createdProject = await createProject(projectValues, user.id, activeWorkspaceId);
      toast.success("Projeto criado.");
      setProjectValues(defaultProjectValues);
      setProjectDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
      setActiveProjectId(createdProject.id);
      resetFilters();
    } catch (createError) {
      toast.error(createError instanceof Error ? createError.message : "Nao foi possivel criar o projeto.");
    } finally {
      setProjectPending(false);
    }
  }

  async function handleCreateWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user) {
      return;
    }

    setWorkspacePending(true);

    try {
      const createdWorkspace = await createWorkspace(workspaceValues, user.id);
      toast.success("Workspace criado.");
      setWorkspaceValues(defaultWorkspaceValues);
      setWorkspaceCreateDialogOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
      setActiveWorkspaceId(createdWorkspace.id);
    } catch (createError) {
      toast.error(createError instanceof Error ? createError.message : "Falha ao criar workspace.");
    } finally {
      setWorkspacePending(false);
    }
  }

  async function handleCreateFolder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!activeProjectId) {
      return;
    }

    if (!projectCanWrite) {
      toast.error("Seu papel neste projeto nao permite criar pastas.");
      return;
    }

    setFolderPending(true);

    try {
      const result = await createProjectFolder({
        ...folderValues,
        project_id: activeProjectId,
      });
      toast.success("Pasta criada com board inicial.");
      setFolderDialogOpen(false);
      setFolderValues(defaultFolderValues(activeProjectId));
      setActiveBoardId(result.boardId);
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
      await queryClient.invalidateQueries({ queryKey: ["workspace", activeProjectId] });
    } catch (folderError) {
      toast.error(folderError instanceof Error ? folderError.message : "Falha ao criar pasta.");
    } finally {
      setFolderPending(false);
    }
  }

  async function handleSaveCard(values: Parameters<typeof saveCard>[0]) {
    if (!user || !workspace) {
      return;
    }

    if (!projectCanWrite) {
      toast.error("Seu papel neste projeto e apenas de visualizacao.");
      return;
    }

    const targetList = workspace.lists.find((item) => item.id === values.list_id);

    try {
      await saveCard(values, user.id, deriveCompletedAt(targetList?.name ?? ""));
      toast.success("Card salvo.");
      setTaskDialogOpen(false);
      setEditingCard(null);
      setSeedListId("");
      await queryClient.invalidateQueries({ queryKey: ["workspace", activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "Falha ao salvar card.");
    }
  }

  async function handleDeleteCard(cardId: string) {
    if (!projectCanWrite) {
      toast.error("Seu papel neste projeto e apenas de visualizacao.");
      return;
    }

    try {
      await deleteCard(cardId);
      toast.success("Card removido.");
      setTaskDialogOpen(false);
      setEditingCard(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace", activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
    } catch (deleteError) {
      toast.error(deleteError instanceof Error ? deleteError.message : "Falha ao excluir card.");
    }
  }

  async function handleMoveCard(cardId: string, targetListId: string, targetIndex: number) {
    if (!projectCanWrite) {
      toast.error("Seu papel neste projeto e apenas de visualizacao.");
      return false;
    }

    const card = cards.find((item) => item.id === cardId);
    const targetList = lists.find((item) => item.id === targetListId);

    if (!card || !targetList || !board) {
      return;
    }

    const targetCards = cards
      .filter((item) => item.list_id === targetListId && item.id !== cardId)
      .sort((left, right) => left.position - right.position);

    const previous = targetCards[targetIndex - 1];
    const next = targetCards[targetIndex];
    let position = Date.now();

    if (!previous && !next) {
      position = 1000;
    } else if (!previous && next) {
      position = next.position - 1000;
    } else if (previous && !next) {
      position = previous.position + 1000;
    } else if (previous && next) {
      position = (previous.position + next.position) / 2;
    }

    const previousWorkspace = queryClient.getQueryData<WorkspaceSnapshot>(["workspace", activeProjectId]);

    updateWorkspaceCache((snapshot) => ({
      ...snapshot,
      cards: snapshot.cards.map((entry) =>
        entry.id === cardId
          ? {
              ...entry,
              board_id: board.id,
              completed_at: deriveCompletedAt(targetList.name),
              list_id: targetListId,
              position,
            }
          : entry,
      ),
    }));

    try {
      await moveCard({
        boardId: board.id,
        cardId,
        completedAt: deriveCompletedAt(targetList.name),
        listId: targetListId,
        position,
      });
      await queryClient.invalidateQueries({ queryKey: ["workspace", activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
      return true;
    } catch (moveError) {
      if (previousWorkspace) {
        queryClient.setQueryData(["workspace", activeProjectId], previousWorkspace);
      }
      toast.error(moveError instanceof Error ? moveError.message : "Nao foi possivel mover o card.");
      return false;
    }
  }

  async function handleCompleteCard(card: Card) {
    if (!projectCanWrite) {
      toast.error("Seu papel neste projeto e apenas de visualizacao.");
      return;
    }

    const doneList = lists.find((item) =>
      ["concluido", "concluida", "done", "finalizado", "finalizada"].some((value) =>
        item.name.toLowerCase().includes(value),
      ),
    );

    if (!doneList || !board) {
      toast.error("Nao encontrei uma lista de concluido neste board.");
      return;
    }

    const targetCards = cards.filter((item) => item.list_id === doneList.id && item.id !== card.id);

    try {
      const moved = await handleMoveCard(card.id, doneList.id, targetCards.length);
      if (!moved) {
        return;
      }
      toast.success("Card concluido.");
    } catch (completeError) {
      toast.error(completeError instanceof Error ? completeError.message : "Falha ao concluir card.");
    }
  }

  async function handleSaveGoal(values: GoalFormValues) {
    if (!projectCanWrite) {
      toast.error("Seu papel neste projeto e apenas de visualizacao.");
      return;
    }

    try {
      await saveGoal(values);
      toast.success("Meta salva.");
      setGoalDialogOpen(false);
      setEditingGoal(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace", activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
    } catch (goalError) {
      toast.error(goalError instanceof Error ? goalError.message : "Falha ao salvar meta.");
    }
  }

  async function handleDeleteGoal(goalId: string) {
    if (!projectCanWrite) {
      toast.error("Seu papel neste projeto e apenas de visualizacao.");
      return;
    }

    const previousWorkspace = queryClient.getQueryData<WorkspaceSnapshot>(["workspace", activeProjectId]);

    updateWorkspaceCache((snapshot) => ({
      ...snapshot,
      goals: snapshot.goals.filter((goal) => goal.id !== goalId),
    }));

    try {
      await deleteGoal(goalId);
      toast.success("Meta excluida.");
      setGoalDialogOpen(false);
      setEditingGoal(null);
      await queryClient.invalidateQueries({ queryKey: ["workspace", activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
    } catch (deleteError) {
      if (previousWorkspace) {
        queryClient.setQueryData(["workspace", activeProjectId], previousWorkspace);
      }
      toast.error(deleteError instanceof Error ? deleteError.message : "Falha ao excluir meta.");
    }
  }

  async function handleToggleChecklistItem(itemId: string, isDone: boolean) {
    if (!projectCanWrite) {
      toast.error("Seu papel neste projeto e apenas de visualizacao.");
      return;
    }

    const previousWorkspace = queryClient.getQueryData<WorkspaceSnapshot>(["workspace", activeProjectId]);

    updateWorkspaceCache((snapshot) => ({
      ...snapshot,
      cards: snapshot.cards.map((card) => ({
        ...card,
        checklist: card.checklist.map((item) =>
          item.id === itemId
            ? {
                ...item,
                is_done: isDone,
              }
            : item,
        ),
      })),
    }));

    try {
      await toggleChecklistItem(itemId, isDone);
      await queryClient.invalidateQueries({ queryKey: ["workspace", activeProjectId] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
    } catch (toggleError) {
      if (previousWorkspace) {
        queryClient.setQueryData(["workspace", activeProjectId], previousWorkspace);
      }
      toast.error(toggleError instanceof Error ? toggleError.message : "Falha ao atualizar checklist.");
      throw toggleError;
    }
  }

  async function refreshAccessQueries() {
    await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    await queryClient.invalidateQueries({ queryKey: ["projects"] });
    await queryClient.invalidateQueries({ queryKey: ["workspace", activeProjectId] });
    await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
  }

  async function handleAddWorkspaceMember(email: string, role: MemberRole) {
    if (!activeWorkspace) {
      return;
    }

    if (!workspaceCanManage) {
      toast.error("Somente admin ou owner do workspace podem gerenciar membros.");
      return;
    }

    try {
      await addWorkspaceMemberByEmail(activeWorkspace.id, email, role);
      toast.success("Membro adicionado ao workspace.");
      await refreshAccessQueries();
    } catch (memberError) {
      toast.error(memberError instanceof Error ? memberError.message : "Falha ao adicionar membro.");
      throw memberError;
    }
  }

  async function handleUpdateWorkspaceMemberRole(userId: string, role: MemberRole) {
    if (!activeWorkspace) {
      return;
    }

    if (!workspaceCanManage) {
      toast.error("Somente admin ou owner do workspace podem gerenciar membros.");
      return;
    }

    try {
      await updateWorkspaceMemberRole(activeWorkspace.id, userId, role);
      toast.success("Permissao do workspace atualizada.");
      await refreshAccessQueries();
    } catch (memberError) {
      toast.error(memberError instanceof Error ? memberError.message : "Falha ao atualizar permissao.");
      throw memberError;
    }
  }

  async function handleRemoveWorkspaceMember(userId: string) {
    if (!activeWorkspace) {
      return;
    }

    if (!workspaceCanManage) {
      toast.error("Somente admin ou owner do workspace podem gerenciar membros.");
      return;
    }

    try {
      await removeWorkspaceMember(activeWorkspace.id, userId);
      toast.success("Membro removido do workspace.");
      await refreshAccessQueries();
    } catch (memberError) {
      toast.error(memberError instanceof Error ? memberError.message : "Falha ao remover membro.");
      throw memberError;
    }
  }

  async function handleAddProjectMember(userId: string, role: MemberRole) {
    if (!activeProject) {
      return;
    }

    if (!projectCanManage) {
      toast.error("Somente admin ou owner do projeto podem gerenciar acessos.");
      return;
    }

    try {
      await addProjectMember(activeProject.id, userId, role);
      toast.success("Membro adicionado ao projeto.");
      await refreshAccessQueries();
    } catch (memberError) {
      toast.error(memberError instanceof Error ? memberError.message : "Falha ao adicionar membro ao projeto.");
      throw memberError;
    }
  }

  async function handleUpdateProjectMemberRole(userId: string, role: MemberRole) {
    if (!activeProject) {
      return;
    }

    if (!projectCanManage) {
      toast.error("Somente admin ou owner do projeto podem gerenciar acessos.");
      return;
    }

    try {
      await updateProjectMemberRole(activeProject.id, userId, role);
      toast.success("Permissao do projeto atualizada.");
      await refreshAccessQueries();
    } catch (memberError) {
      toast.error(memberError instanceof Error ? memberError.message : "Falha ao atualizar role do projeto.");
      throw memberError;
    }
  }

  async function handleRemoveProjectMember(userId: string) {
    if (!activeProject) {
      return;
    }

    if (!projectCanManage) {
      toast.error("Somente admin ou owner do projeto podem gerenciar acessos.");
      return;
    }

    try {
      await removeProjectMember(activeProject.id, userId);
      toast.success("Membro removido do projeto.");
      await refreshAccessQueries();
    } catch (memberError) {
      toast.error(memberError instanceof Error ? memberError.message : "Falha ao remover membro do projeto.");
      throw memberError;
    }
  }

  function handleEditGoal(goal: Goal) {
    setEditingGoal(goal);
    setGoalDialogOpen(true);
  }

  function handleSelectWorkspace(workspaceId: string) {
    setActiveWorkspaceId(workspaceId);
  }

  function handleSelectProject(projectId: string) {
    const project = projects.find((entry) => entry.id === projectId);

    if (project) {
      setActiveWorkspaceId(project.workspace_id);
    }

    setActiveProjectId(projectId);
  }

  function handleSelectBoardFromMap(boardId: string) {
    setActiveBoardId(boardId);
    setWorkspaceView("board");
  }

  async function handleSignOut() {
    try {
      await signOut();
      router.replace("/");
    } catch (signOutError) {
      toast.error(signOutError instanceof Error ? signOutError.message : "Falha ao sair.");
    }
  }

  async function handleDeleteProject() {
    if (!activeProject) {
      return;
    }

    if (!projectCanManage) {
      toast.error("Somente admin ou owner do projeto podem excluir este projeto.");
      return;
    }

    if (projectDeleteConfirmation.trim() !== activeProject.name) {
      toast.error("Digite o nome exato do projeto para confirmar a exclusao.");
      return;
    }

    setProjectDeletePending(true);

    try {
      const remainingProjects = projects.filter((project) => project.id !== activeProject.id);

      await deleteProject(activeProject.id);
      queryClient.setQueryData(["projects"], remainingProjects);
      queryClient.setQueryData(
        ["portfolio"],
        portfolioQuery.data
          ? {
              ...portfolioQuery.data,
              cards: portfolioQuery.data.cards.filter((card) => card.project_id !== activeProject.id),
              folders: portfolioQuery.data.folders.filter(
                (folder) => folder.project_id !== activeProject.id,
              ),
              goals: portfolioQuery.data.goals.filter((goal) => goal.project_id !== activeProject.id),
              lists: portfolioQuery.data.lists.filter((list) => list.project_id !== activeProject.id),
              members: portfolioQuery.data.members.filter(
                (member) => member.project_id !== activeProject.id,
              ),
              projects: remainingProjects,
            }
          : portfolioQuery.data,
      );
      toast.success("Projeto excluido.");
      setDeleteProjectDialogOpen(false);
      setProjectDeleteConfirmation("");
      setTaskDialogOpen(false);
      setGoalDialogOpen(false);
      setEditingCard(null);
      setEditingGoal(null);
      setSeedListId("");
      resetFilters();
      setActiveBoardId("");
      setActiveProjectId(remainingProjects[0]?.id ?? "");
      await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      await queryClient.invalidateQueries({ queryKey: ["portfolio"] });
      await queryClient.invalidateQueries({ queryKey: ["workspace"] });
    } catch (deleteError) {
      toast.error(deleteError instanceof Error ? deleteError.message : "Falha ao excluir projeto.");
    } finally {
      setProjectDeletePending(false);
    }
  }

  if (
    loading ||
    profileQuery.isLoading ||
    projectsQuery.isLoading ||
    workspacesQuery.isLoading ||
    portfolioQuery.isLoading
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-3 rounded-full border border-white/10 bg-white/5 px-6 py-3 text-sm text-slate-200">
          <Spinner />
          Carregando workspace...
        </div>
      </div>
    );
  }

  if (!user || !profileQuery.data) {
    return null;
  }

  return (
    <main className="mx-auto max-w-[1480px] overflow-x-clip px-3 py-4 sm:px-4 md:py-5 lg:px-5 lg:py-6 xl:px-6">
      <div className="grid items-start gap-5 xl:grid-cols-[300px_minmax(0,1fr)] 2xl:grid-cols-[320px_minmax(0,1fr)]">
        <ProjectSidebar
          activeBoardId={board?.id ?? ""}
          activeProjectId={activeProjectId}
          activeWorkspaceId={activeWorkspaceId}
          canCreateProject={workspaceCanWrite}
          canManageWorkspace={workspaceCanManage}
          onCreateProject={() => setProjectDialogOpen(true)}
          onCreateWorkspace={() => setWorkspaceCreateDialogOpen(true)}
          onManageWorkspace={() => setWorkspaceAccessDialogOpen(true)}
          onSelectBoard={setActiveBoardId}
          onSelectProject={handleSelectProject}
          onSelectWorkspace={handleSelectWorkspace}
          onSignOut={handleSignOut}
          profile={profileQuery.data}
          projects={workspaceProjects}
          workspaces={workspaces}
        />

        <section className="min-w-0 space-y-5 lg:space-y-6">
          <CardShell className="overflow-hidden rounded-[32px] p-5 md:p-6 lg:p-7">
            <div className="flex flex-col gap-5 xl:flex-row xl:items-start xl:justify-between">
              <div className="min-w-0 max-w-3xl">
                <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-cyan-200 uppercase">
                  <Sparkles size={14} />
                  Operacao central
                </p>
                <h1 className="mt-3 break-words font-mono text-[clamp(2rem,3.4vw,3.5rem)] leading-tight font-semibold text-white">
                  {activeProject?.name ?? "Crie seu primeiro projeto"}
                </h1>
                <p className="mt-3 text-sm leading-7 text-slate-300 lg:text-base">
                  {activeProject?.description ??
                    "Estruture boards, cards e metas para acompanhar execucao, ownership e prazo em uma so visao."}
                </p>
              </div>

              <div className="flex shrink-0 flex-wrap gap-3 xl:max-w-[420px] xl:justify-end">
                <Button
                  className="gap-2"
                  disabled={!activeProject || !projectCanWrite}
                  onClick={() => {
                    setEditingCard(null);
                    setSeedListId(lists[0]?.id ?? "");
                    setTaskDialogOpen(true);
                  }}
                >
                  <Plus size={16} />
                  Novo card
                </Button>
                <Button
                  className="gap-2"
                  disabled={!activeProject || !projectCanWrite}
                  onClick={() => {
                    setFolderValues(defaultFolderValues(activeProjectId));
                    setFolderDialogOpen(true);
                  }}
                  variant="secondary"
                >
                  <Plus size={16} />
                  Nova pasta
                </Button>
                <Button
                  className="gap-2"
                  disabled={!activeProject || !projectCanWrite}
                  onClick={() => {
                    setEditingGoal(null);
                    setGoalDialogOpen(true);
                  }}
                  variant="outline"
                >
                  <Target size={16} />
                  Nova meta
                </Button>
                <Button
                  className="gap-2"
                  disabled={!activeProject || !projectCanManage}
                  onClick={() => setProjectAccessDialogOpen(true)}
                  variant="secondary"
                >
                  <ShieldCheck size={16} />
                  Acessos
                </Button>
                <Button
                  className="gap-2"
                  disabled={!activeProject || !projectCanManage}
                  onClick={() => setDeleteProjectDialogOpen(true)}
                  variant="danger"
                >
                  <Trash2 size={16} />
                  Excluir projeto
                </Button>
              </div>
            </div>

            {activeProject ? (
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Badge>Workspace: {activeWorkspace?.name ?? "Sem workspace"}</Badge>
                <Badge>Acesso workspace: {currentWorkspaceRole ? ROLE_LABELS[currentWorkspaceRole] : "N/D"}</Badge>
                <Badge>Pasta: {activeFolder?.name ?? "Sem pasta"}</Badge>
                <Badge>Board: {board?.name ?? "Sem board"}</Badge>
                <Badge>Acesso projeto: {currentProjectRole ? ROLE_LABELS[currentProjectRole] : "N/D"}</Badge>
                <Badge>Pastas: {folders.length}</Badge>
                <Badge>Membros: {activeProject.members.length}</Badge>
                <Badge>Atualizado em {formatDate(activeProject.updated_at, "dd/MM/yyyy")}</Badge>
              </div>
            ) : null}
          </CardShell>

          {workspaces.length === 0 ? (
            <CardShell className="rounded-[32px] p-8 text-center">
              <h2 className="font-mono text-2xl font-semibold text-white">Nenhum workspace criado ainda</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-400">
                Comece criando um workspace. Depois voce podera convidar usuarios, definir roles e
                abrir projetos com acesso controlado.
              </p>
              <Button className="mt-6" onClick={() => setWorkspaceCreateDialogOpen(true)}>
                Criar primeiro workspace
              </Button>
            </CardShell>
          ) : workspaceProjects.length === 0 ? (
            <CardShell className="rounded-[32px] p-8 text-center">
              <h2 className="font-mono text-2xl font-semibold text-white">Nenhum projeto neste workspace</h2>
              <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-slate-400">
                O workspace ja esta pronto. Agora crie projetos e distribua o acesso por equipe e por projeto.
              </p>
              <Button className="mt-6" disabled={!workspaceCanWrite} onClick={() => setProjectDialogOpen(true)}>
                Criar primeiro projeto
              </Button>
            </CardShell>
          ) : (
            <>
              <Dashboard
                activeProject={activeProject}
                portfolio={
                  scopedPortfolio ?? {
                    cards: [],
                    folders: [],
                    goals: [],
                    lists: [],
                    members: [],
                    projects: [],
                    workspaces: [],
                  }
                }
              />

              <CardShell className="rounded-[30px] p-3">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <p className="text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
                      Central de execucao
                    </p>
                    <h3 className="mt-2 text-xl font-semibold text-white">Escolha a forma de analisar o projeto</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {WORKSPACE_VIEWS.map((view) => {
                      const Icon = view.icon;
                      const selected = workspaceView === view.id;

                      return (
                        <button
                          className={`inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition ${
                            selected
                              ? "border-cyan-400/30 bg-cyan-400/15 text-cyan-100"
                              : "border-white/10 bg-white/5 text-slate-300 hover:border-white/20 hover:bg-white/8"
                          }`}
                          key={view.id}
                          onClick={() => setWorkspaceView(view.id)}
                          type="button"
                        >
                          <Icon size={16} />
                          {view.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </CardShell>

              {workspaceQuery.isLoading ? (
                <CardShell className="rounded-[32px] p-8 text-center text-slate-300">
                  Carregando board...
                </CardShell>
              ) : workspaceQuery.isError ? (
                <CardShell className="rounded-[32px] p-8 text-center text-rose-200">
                  {workspaceQuery.error instanceof Error
                    ? workspaceQuery.error.message
                    : "Nao foi possivel carregar o projeto selecionado."}
                </CardShell>
              ) : workspaceView === "board" ? (
                <KanbanBoard
                  canEdit={projectCanWrite}
                  cards={cards}
                  filters={filters}
                  lists={lists}
                  members={workspace?.members ?? []}
                  onCompleteCard={handleCompleteCard}
                  onCreateCard={(listId) => {
                    setEditingCard(null);
                    setSeedListId(listId);
                    setTaskDialogOpen(true);
                  }}
                  onEditCard={(card) => {
                    setEditingCard(card);
                    setTaskDialogOpen(true);
                  }}
                  onFilterChange={(key, value) => setFilter(key, value as never)}
                  onMoveCard={handleMoveCard}
                  onResetFilters={resetFilters}
                />
              ) : workspaceView === "checklist" ? (
                <ChecklistView
                  boards={workspace?.boards ?? []}
                  canEdit={projectCanWrite}
                  cards={projectCards}
                  onEditCard={(card) => {
                    setEditingCard(card);
                    setTaskDialogOpen(true);
                  }}
                  onToggleItem={handleToggleChecklistItem}
                />
              ) : workspaceView === "calendar" ? (
                <CalendarView
                  activeBoardId={board?.id}
                  boards={workspace?.boards ?? []}
                  cards={projectCards}
                  folders={folders}
                  goals={projectGoals}
                  lists={workspace?.lists ?? []}
                  onEditCard={(card) => {
                    setEditingCard(card);
                    setTaskDialogOpen(true);
                  }}
                  onEditGoal={handleEditGoal}
                />
              ) : workspaceView === "timeline" ? (
                <GanttView
                  activeBoardId={board?.id}
                  boards={workspace?.boards ?? []}
                  cards={projectCards}
                  folders={folders}
                  goals={projectGoals}
                  onEditCard={(card) => {
                    setEditingCard(card);
                    setTaskDialogOpen(true);
                  }}
                  onEditGoal={handleEditGoal}
                />
              ) : (
                <ProjectMapView
                  boards={workspace?.boards ?? []}
                  cards={projectCards}
                  folders={folders}
                  goals={projectGoals}
                  onEditGoal={handleEditGoal}
                  onSelectBoard={handleSelectBoardFromMap}
                  project={workspace?.project ?? null}
                />
              )}
            </>
          )}

          {error ? (
            <CardShell className="rounded-[28px] border-amber-300/20 bg-amber-400/10 text-sm text-amber-100">
              {error}
            </CardShell>
          ) : null}
        </section>
      </div>

      {workspaceCreateDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 px-4 py-4 backdrop-blur md:items-center">
          <div className="w-full max-w-2xl rounded-[32px] border border-white/10 bg-slate-900 p-6">
            <h3 className="font-mono text-2xl font-semibold text-white">Novo workspace</h3>
            <p className="mt-2 text-sm text-slate-400">
              O workspace e a camada principal da empresa, equipe ou area responsavel pelos projetos.
            </p>

            <form className="mt-6 space-y-4" onSubmit={handleCreateWorkspace}>
              <label className="space-y-2">
                <span className="text-sm text-slate-300">Nome</span>
                <Input
                  onChange={(event) =>
                    setWorkspaceValues((state) => ({ ...state, name: event.target.value }))
                  }
                  required
                  value={workspaceValues.name}
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm text-slate-300">Descricao</span>
                <Textarea
                  onChange={(event) =>
                    setWorkspaceValues((state) => ({ ...state, description: event.target.value }))
                  }
                  value={workspaceValues.description}
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm text-slate-300">Cor destaque</span>
                <div className="grid grid-cols-4 gap-3">
                  {PROJECT_COLOR_PALETTE.map((colorOption) => {
                    const selected = workspaceValues.color === colorOption.value;

                    return (
                      <button
                        className={`rounded-[22px] border px-3 py-3 text-left transition ${
                          selected
                            ? "border-white/40 bg-white/10 shadow-[0_0_0_1px_rgba(255,255,255,0.1)]"
                            : "border-white/10 bg-slate-950/50 hover:border-white/20 hover:bg-white/5"
                        }`}
                        key={colorOption.value}
                        onClick={() =>
                          setWorkspaceValues((state) => ({ ...state, color: colorOption.value }))
                        }
                        type="button"
                      >
                        <span
                          className="block h-10 rounded-2xl border border-white/10"
                          style={{ backgroundColor: colorOption.value }}
                        />
                        <span className="mt-2 block text-xs font-medium text-slate-200">
                          {colorOption.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </label>

              <div className="flex justify-end gap-3">
                <Button
                  disabled={workspacePending}
                  onClick={() => {
                    setWorkspaceCreateDialogOpen(false);
                    setWorkspaceValues(defaultWorkspaceValues);
                  }}
                  variant="secondary"
                >
                  Cancelar
                </Button>
                <Button className="gap-2" disabled={workspacePending} type="submit">
                  {workspacePending ? <Spinner /> : null}
                  Criar workspace
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {projectDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 px-4 py-4 backdrop-blur md:items-center">
          <div className="w-full max-w-2xl rounded-[32px] border border-white/10 bg-slate-900 p-6">
            <h3 className="font-mono text-2xl font-semibold text-white">Novo projeto</h3>
            <p className="mt-2 text-sm text-slate-400">
              O sistema cria automaticamente o board principal e listas base.
            </p>

            <form className="mt-6 space-y-4" onSubmit={handleCreateProject}>
              <label className="space-y-2">
                <span className="text-sm text-slate-300">Nome</span>
                <Input
                  onChange={(event) =>
                    setProjectValues((state) => ({ ...state, name: event.target.value }))
                  }
                  required
                  value={projectValues.name}
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm text-slate-300">Descricao</span>
                <Textarea
                  onChange={(event) =>
                    setProjectValues((state) => ({ ...state, description: event.target.value }))
                  }
                  value={projectValues.description}
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm text-slate-300">Cor destaque</span>
                <div className="grid grid-cols-4 gap-3">
                  {PROJECT_COLOR_PALETTE.map((colorOption) => {
                    const selected = projectValues.color === colorOption.value;

                    return (
                      <button
                        className={`rounded-[22px] border px-3 py-3 text-left transition ${
                          selected
                            ? "border-white/40 bg-white/10 shadow-[0_0_0_1px_rgba(255,255,255,0.1)]"
                            : "border-white/10 bg-slate-950/50 hover:border-white/20 hover:bg-white/5"
                        }`}
                        key={colorOption.value}
                        onClick={() =>
                          setProjectValues((state) => ({ ...state, color: colorOption.value }))
                        }
                        type="button"
                      >
                        <span
                          className="block h-10 rounded-2xl border border-white/10"
                          style={{ backgroundColor: colorOption.value }}
                        />
                        <span className="mt-2 block text-xs font-medium text-slate-200">
                          {colorOption.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </label>

              <div className="flex justify-end gap-3">
                <Button
                  disabled={projectPending}
                  onClick={() => {
                    setProjectDialogOpen(false);
                    setProjectValues(defaultProjectValues);
                  }}
                  variant="secondary"
                >
                  Cancelar
                </Button>
                <Button className="gap-2" disabled={projectPending} type="submit">
                  {projectPending ? <Spinner /> : null}
                  Criar projeto
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {folderDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 px-4 py-4 backdrop-blur md:items-center">
          <div className="w-full max-w-2xl rounded-[32px] border border-white/10 bg-slate-900 p-6">
            <h3 className="font-mono text-2xl font-semibold text-white">Nova pasta</h3>
            <p className="mt-2 text-sm text-slate-400">
              Cada pasta ganha um board inicial para organizar entregas e analises daquele contexto.
            </p>

            <form className="mt-6 space-y-4" onSubmit={handleCreateFolder}>
              <label className="space-y-2">
                <span className="text-sm text-slate-300">Nome da pasta</span>
                <Input
                  onChange={(event) =>
                    setFolderValues((state) => ({ ...state, name: event.target.value }))
                  }
                  placeholder="Ex.: Implantacao, Compliance, Operacao"
                  required
                  value={folderValues.name}
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm text-slate-300">Descricao</span>
                <Textarea
                  onChange={(event) =>
                    setFolderValues((state) => ({ ...state, description: event.target.value }))
                  }
                  value={folderValues.description}
                />
              </label>
              <label className="space-y-2">
                <span className="text-sm text-slate-300">Cor da pasta</span>
                <div className="grid grid-cols-4 gap-3">
                  {PROJECT_COLOR_PALETTE.map((colorOption) => {
                    const selected = folderValues.color === colorOption.value;

                    return (
                      <button
                        className={`rounded-[22px] border px-3 py-3 text-left transition ${
                          selected
                            ? "border-white/40 bg-white/10 shadow-[0_0_0_1px_rgba(255,255,255,0.1)]"
                            : "border-white/10 bg-slate-950/50 hover:border-white/20 hover:bg-white/5"
                        }`}
                        key={colorOption.value}
                        onClick={() =>
                          setFolderValues((state) => ({ ...state, color: colorOption.value }))
                        }
                        type="button"
                      >
                        <span
                          className="block h-10 rounded-2xl border border-white/10"
                          style={{ backgroundColor: colorOption.value }}
                        />
                        <span className="mt-2 block text-xs font-medium text-slate-200">
                          {colorOption.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </label>

              <div className="flex justify-end gap-3">
                <Button
                  disabled={folderPending}
                  onClick={() => {
                    setFolderDialogOpen(false);
                    setFolderValues(defaultFolderValues(activeProjectId));
                  }}
                  variant="secondary"
                >
                  Cancelar
                </Button>
                <Button className="gap-2" disabled={folderPending} type="submit">
                  {folderPending ? <Spinner /> : null}
                  Criar pasta
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {deleteProjectDialogOpen && activeProject ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/70 px-4 py-4 backdrop-blur md:items-center">
          <div className="w-full max-w-xl rounded-[32px] border border-rose-400/20 bg-slate-900 p-6">
            <h3 className="font-mono text-2xl font-semibold text-white">Excluir projeto</h3>
            <p className="mt-3 text-sm leading-7 text-slate-300">
              Essa acao remove o projeto, boards, listas, cards, metas e checklists em cascata.
            </p>
            <p className="mt-3 text-sm leading-7 text-rose-200">
              Para confirmar, digite exatamente: <strong>{activeProject.name}</strong>
            </p>

            <div className="mt-5 space-y-2">
              <span className="text-sm text-slate-300">Nome do projeto</span>
              <Input
                onChange={(event) => setProjectDeleteConfirmation(event.target.value)}
                placeholder={activeProject.name}
                value={projectDeleteConfirmation}
              />
            </div>

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button
                disabled={projectDeletePending}
                onClick={() => {
                  setDeleteProjectDialogOpen(false);
                  setProjectDeleteConfirmation("");
                }}
                variant="secondary"
              >
                Cancelar
              </Button>
              <Button
                className="gap-2"
                disabled={projectDeletePending || projectDeleteConfirmation.trim() !== activeProject.name}
                onClick={handleDeleteProject}
                variant="danger"
              >
                {projectDeletePending ? <Spinner /> : <Trash2 size={16} />}
                Confirmar exclusao
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <WorkspaceAccessDialog
        canManage={workspaceCanManage}
        onAddMember={handleAddWorkspaceMember}
        onClose={() => setWorkspaceAccessDialogOpen(false)}
        onRemoveMember={handleRemoveWorkspaceMember}
        onUpdateRole={handleUpdateWorkspaceMemberRole}
        open={workspaceAccessDialogOpen}
        workspace={activeWorkspace}
      />

      <ProjectAccessDialog
        canManage={projectCanManage}
        onAddMember={handleAddProjectMember}
        onClose={() => setProjectAccessDialogOpen(false)}
        onRemoveMember={handleRemoveProjectMember}
        onUpdateRole={handleUpdateProjectMemberRole}
        open={projectAccessDialogOpen}
        project={activeProject}
        workspaceMembers={activeWorkspace?.members ?? []}
      />

      <TaskDialog
        boards={workspace?.boards ?? []}
        card={editingCard}
        currentUserId={user.id}
        lists={workspace?.lists ?? []}
        members={workspace?.members ?? []}
        onClose={() => {
          setTaskDialogOpen(false);
          setEditingCard(null);
          setSeedListId("");
        }}
        onDelete={handleDeleteCard}
        onSave={handleSaveCard}
        open={taskDialogOpen}
        projectId={activeProjectId}
        readOnly={!projectCanWrite}
        seedListId={seedListId}
      />

      <GoalDialog
        boards={workspace?.boards ?? []}
        currentBoardId={board?.id}
        currentFolderId={board?.folder_id}
        currentUserId={user.id}
        folders={folders}
        goal={editingGoal}
        members={workspace?.members ?? []}
        onClose={() => {
          setGoalDialogOpen(false);
          setEditingGoal(null);
        }}
        onDelete={handleDeleteGoal}
        onSave={handleSaveGoal}
        open={goalDialogOpen}
        projectId={activeProjectId}
        readOnly={!projectCanWrite}
      />
    </main>
  );
}
