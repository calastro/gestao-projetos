"use client";

import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isDoneList } from "@/lib/utils";
import type {
  Board,
  BoardList,
  Card,
  CardFormValues,
  FolderFormValues,
  Goal,
  GoalFormValues,
  Label,
  MemberRole,
  PortfolioSnapshot,
  Profile,
  Project,
  ProjectFolder,
  ProjectFormValues,
  ProjectMember,
  ProjectOverview,
  Workspace,
  WorkspaceFormValues,
  WorkspaceMember,
  WorkspaceOverview,
  WorkspaceSnapshot,
} from "@/types/app";

const DEFAULT_LISTS = [
  { color: "#1d4ed8", name: "Backlog" },
  { color: "#9333ea", name: "Em andamento" },
  { color: "#f97316", name: "Em revisao" },
  { color: "#16a34a", name: "Concluido" },
];

const LABEL_COLORS = ["#22c55e", "#f97316", "#38bdf8", "#e879f9", "#facc15", "#fb7185"];

function requireData<T>(value: T | null, message: string): T {
  if (!value) {
    throw new Error(message);
  }

  return value;
}

function mapProfile(row: {
  avatar_url: string | null;
  email: string;
  full_name: string;
  id: string;
}): Profile {
  return row;
}

function mapMember(row: {
  project_id: string;
  role: ProjectMember["role"];
  user: {
    avatar_url: string | null;
    email: string;
    full_name: string;
    id: string;
  } | null;
}): ProjectMember {
  return {
    project_id: row.project_id,
    role: row.role,
    user: mapProfile(
      requireData(row.user, "Membro sem perfil associado. Verifique o schema do Supabase."),
    ),
  };
}

function mapWorkspaceMember(row: {
  role: WorkspaceMember["role"];
  user: {
    avatar_url: string | null;
    email: string;
    full_name: string;
    id: string;
  } | null;
  workspace_id: string;
}): WorkspaceMember {
  return {
    role: row.role,
    user: mapProfile(
      requireData(row.user, "Membro do workspace sem perfil associado. Verifique o schema do Supabase."),
    ),
    workspace_id: row.workspace_id,
  };
}

async function fetchWorkspaceGraph() {
  const supabase = getSupabaseBrowserClient();

  const [
    { data: workspaces, error: workspacesError },
    { data: workspaceMembers, error: workspaceMembersError },
    { data: projects, error: projectsError },
    { data: folders, error: foldersError },
    { data: boards, error: boardsError },
    { data: projectMembers, error: projectMembersError },
  ] = await Promise.all([
    supabase.from("workspaces").select("*").order("updated_at", { ascending: false }),
    supabase
      .from("workspace_members")
      .select(
        "workspace_id, role, user:profiles!workspace_members_user_id_fkey(id, full_name, email, avatar_url)",
      ),
    supabase.from("projects").select("*").order("updated_at", { ascending: false }),
    supabase.from("project_folders").select("*").order("position"),
    supabase.from("boards").select("*").order("position"),
    supabase
      .from("project_members")
      .select(
        "project_id, role, user:profiles!project_members_user_id_fkey(id, full_name, email, avatar_url)",
      ),
  ]);

  if (workspacesError) throw new Error(workspacesError.message);
  if (workspaceMembersError) throw new Error(workspaceMembersError.message);
  if (projectsError) throw new Error(projectsError.message);
  if (foldersError) throw new Error(foldersError.message);
  if (boardsError) throw new Error(boardsError.message);
  if (projectMembersError) throw new Error(projectMembersError.message);

  const workspaceItems = (workspaces ?? []) as Workspace[];
  const projectItems = (projects ?? []) as Project[];
  const folderItems = (folders ?? []) as ProjectFolder[];
  const boardItems = (boards ?? []) as Board[];
  const mappedWorkspaceMembers = (workspaceMembers ?? []).map((member) => mapWorkspaceMember(member as never));
  const mappedProjectMembers = (projectMembers ?? []).map((member) => mapMember(member as never));

  const projectOverviews: ProjectOverview[] = projectItems.map((project) => ({
    ...project,
    boards: boardItems.filter((board) => board.project_id === project.id),
    folders: folderItems.filter((folder) => folder.project_id === project.id),
    members: mappedProjectMembers.filter((member) => member.project_id === project.id),
  }));

  const workspaceOverviews: WorkspaceOverview[] = workspaceItems.map((workspace) => ({
    ...workspace,
    members: mappedWorkspaceMembers.filter((member) => member.workspace_id === workspace.id),
    projects: projectOverviews.filter((project) => project.workspace_id === workspace.id),
  }));

  return {
    projectOverviews,
    workspaceOverviews,
  };
}

export async function fetchWorkspaces(): Promise<WorkspaceOverview[]> {
  const { workspaceOverviews } = await fetchWorkspaceGraph();
  return workspaceOverviews;
}

export async function fetchProjects(): Promise<ProjectOverview[]> {
  const { projectOverviews } = await fetchWorkspaceGraph();
  return projectOverviews;
}

export async function fetchWorkspace(projectId: string): Promise<WorkspaceSnapshot> {
  const supabase = getSupabaseBrowserClient();

  const [
    { data: project, error: projectError },
    { data: folders, error: foldersError },
    { data: boards, error: boardsError },
    { data: lists, error: listsError },
    { data: cards, error: cardsError },
    { data: labels, error: labelsError },
    { data: links, error: linksError },
    { data: checklist, error: checklistError },
    { data: members, error: membersError },
    { data: goals, error: goalsError },
  ] = await Promise.all([
    supabase.from("projects").select("*").eq("id", projectId).single(),
    supabase.from("project_folders").select("*").eq("project_id", projectId).order("position"),
    supabase.from("boards").select("*").eq("project_id", projectId).order("position"),
    supabase.from("board_lists").select("*").eq("project_id", projectId).order("position"),
    supabase.from("cards").select("*").eq("project_id", projectId).order("position"),
    supabase.from("card_labels").select("*").eq("project_id", projectId).order("name"),
    supabase.from("card_label_links").select("*").eq("project_id", projectId),
    supabase.from("checklist_items").select("*").eq("project_id", projectId).order("position"),
    supabase
      .from("project_members")
      .select(
        "project_id, role, user:profiles!project_members_user_id_fkey(id, full_name, email, avatar_url)",
      )
      .eq("project_id", projectId),
    supabase.from("goals").select("*").eq("project_id", projectId).order("due_date"),
  ]);

  if (projectError) throw new Error(projectError.message);
  if (foldersError) throw new Error(foldersError.message);
  if (boardsError) throw new Error(boardsError.message);
  if (listsError) throw new Error(listsError.message);
  if (cardsError) throw new Error(cardsError.message);
  if (labelsError) throw new Error(labelsError.message);
  if (linksError) throw new Error(linksError.message);
  if (checklistError) throw new Error(checklistError.message);
  if (membersError) throw new Error(membersError.message);
  if (goalsError) throw new Error(goalsError.message);

  const labelMap = new Map((labels ?? []).map((label) => [label.id, label as Label]));
  const checklistByCard = new Map<string, Card["checklist"]>();

  for (const item of checklist ?? []) {
    const bucket = checklistByCard.get(item.card_id) ?? [];
    bucket.push(item);
    checklistByCard.set(item.card_id, bucket);
  }

  const labelsByCard = new Map<string, Label[]>();

  for (const link of links ?? []) {
    const label = labelMap.get(link.label_id);

    if (!label) {
      continue;
    }

    const bucket = labelsByCard.get(link.card_id) ?? [];
    bucket.push(label);
    labelsByCard.set(link.card_id, bucket);
  }

  return {
    boards: (boards ?? []) as Board[],
    cards: (cards ?? []).map((card) => ({
      ...(card as Omit<Card, "checklist" | "labels">),
      checklist: checklistByCard.get(card.id) ?? [],
      labels: labelsByCard.get(card.id) ?? [],
    })),
    folders: (folders ?? []) as ProjectFolder[],
    goals: (goals ?? []) as Goal[],
    labels: (labels ?? []) as Label[],
    lists: (lists ?? []) as BoardList[],
    members: (members ?? []).map((member) => mapMember(member as never)),
    project: project as Project,
  };
}

export async function fetchPortfolio(): Promise<PortfolioSnapshot> {
  const workspaces = await fetchWorkspaces();
  const projects = workspaces.flatMap((workspace) => workspace.projects);
  const projectIds = projects.map((project) => project.id);

  if (projectIds.length === 0) {
    return {
      cards: [],
      folders: [],
      goals: [],
      lists: [],
      members: [],
      projects,
      workspaces,
    };
  }

  const supabase = getSupabaseBrowserClient();
  const [
    { data: cards, error: cardsError },
    { data: folders, error: foldersError },
    { data: goals, error: goalsError },
    { data: lists, error: listsError },
  ] = await Promise.all([
    supabase.from("cards").select("*").in("project_id", projectIds),
    supabase.from("project_folders").select("*").in("project_id", projectIds).order("position"),
    supabase.from("goals").select("*").in("project_id", projectIds),
    supabase.from("board_lists").select("*").in("project_id", projectIds).order("position"),
  ]);

  if (cardsError) throw new Error(cardsError.message);
  if (foldersError) throw new Error(foldersError.message);
  if (goalsError) throw new Error(goalsError.message);
  if (listsError) throw new Error(listsError.message);

  return {
    cards: (cards ?? []).map((card) => ({
      ...(card as Omit<Card, "checklist" | "labels">),
      checklist: [],
      labels: [],
    })),
    folders: (folders ?? []) as ProjectFolder[],
    goals: (goals ?? []) as Goal[],
    lists: (lists ?? []) as BoardList[],
    members: projects.flatMap((project) => project.members),
    projects,
    workspaces,
  };
}

export async function createWorkspace(values: WorkspaceFormValues, userId: string) {
  const supabase = getSupabaseBrowserClient();
  const workspaceId = crypto.randomUUID();
  const now = new Date().toISOString();

  const { error: workspaceError } = await supabase.from("workspaces").insert({
    color: values.color,
    description: values.description || null,
    id: workspaceId,
    name: values.name,
    owner_id: userId,
  });

  if (workspaceError) throw new Error(workspaceError.message);

  const { error: memberError } = await supabase.from("workspace_members").insert({
    role: "owner",
    user_id: userId,
    workspace_id: workspaceId,
  });

  if (memberError) throw new Error(memberError.message);

  return {
    color: values.color,
    created_at: now,
    description: values.description || null,
    id: workspaceId,
    name: values.name,
    owner_id: userId,
    updated_at: now,
  } satisfies Workspace;
}

export async function createProject(values: ProjectFormValues, userId: string, workspaceId: string) {
  const supabase = getSupabaseBrowserClient();
  const projectId = crypto.randomUUID();
  const folderId = crypto.randomUUID();
  const boardId = crypto.randomUUID();
  const now = new Date().toISOString();

  const { error: projectError } = await supabase.from("projects").insert({
      id: projectId,
      color: values.color,
      description: values.description || null,
      name: values.name,
      owner_id: userId,
      status: "active",
      workspace_id: workspaceId,
    });

  if (projectError) throw new Error(projectError.message);

  const { error: folderError } = await supabase.from("project_folders").insert({
    color: values.color,
    description: "Pasta principal criada automaticamente",
    id: folderId,
    name: "Operacao principal",
    position: 1,
    project_id: projectId,
  });

  if (folderError) throw new Error(folderError.message);

  const { error: memberError } = await supabase.from("project_members").insert({
    project_id: projectId,
    role: "owner",
    user_id: userId,
  });

  if (memberError) throw new Error(memberError.message);

  const { error: boardError } = await supabase.from("boards").insert({
    description: "Board principal do projeto",
    folder_id: folderId,
    id: boardId,
    is_default: true,
    name: "Roadmap",
    position: 1,
    project_id: projectId,
  });

  if (boardError) throw new Error(boardError.message);

  const { error: listsError } = await supabase.from("board_lists").insert(
    DEFAULT_LISTS.map((list, index) => ({
      board_id: boardId,
      color: list.color,
      name: list.name,
      position: index + 1,
      project_id: projectId,
    })),
  );

  if (listsError) throw new Error(listsError.message);

  return {
    color: values.color,
    created_at: now,
    description: values.description || null,
    id: projectId,
    name: values.name,
    owner_id: userId,
    status: "active",
    updated_at: now,
    workspace_id: workspaceId,
  } satisfies Project;
}

export async function createProjectFolder(values: FolderFormValues) {
  const supabase = getSupabaseBrowserClient();
  const folderId = crypto.randomUUID();
  const boardId = crypto.randomUUID();

  const { data: existingFolders, error: foldersError } = await supabase
    .from("project_folders")
    .select("id")
    .eq("project_id", values.project_id);

  if (foldersError) {
    throw new Error(foldersError.message);
  }

  const folderPosition = (existingFolders?.length ?? 0) + 1;

  const { error: folderError } = await supabase.from("project_folders").insert({
    color: values.color,
    description: values.description || null,
    id: folderId,
    name: values.name,
    position: folderPosition,
    project_id: values.project_id,
  });

  if (folderError) {
    throw new Error(folderError.message);
  }

  const { error: boardError } = await supabase.from("boards").insert({
    description: values.description || `Board inicial da pasta ${values.name}`,
    folder_id: folderId,
    id: boardId,
    is_default: false,
    name: values.name,
    position: folderPosition + 1,
    project_id: values.project_id,
  });

  if (boardError) {
    throw new Error(boardError.message);
  }

  const { error: listsError } = await supabase.from("board_lists").insert(
    DEFAULT_LISTS.map((list, index) => ({
      board_id: boardId,
      color: list.color,
      name: list.name,
      position: index + 1,
      project_id: values.project_id,
    })),
  );

  if (listsError) {
    throw new Error(listsError.message);
  }

  return {
    boardId,
    folderId,
  };
}

async function findProfileByEmail(email: string) {
  const supabase = getSupabaseBrowserClient();
  const normalizedEmail = email.trim().toLowerCase();

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .ilike("email", normalizedEmail)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Nenhum usuario com esse email foi encontrado. Ele precisa ter conta cadastrada.");
  }

  return data as Profile;
}

export async function addWorkspaceMemberByEmail(
  workspaceId: string,
  email: string,
  role: MemberRole,
) {
  const supabase = getSupabaseBrowserClient();
  const profile = await findProfileByEmail(email);
  const { error } = await supabase.from("workspace_members").insert({
    role,
    user_id: profile.id,
    workspace_id: workspaceId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateWorkspaceMemberRole(
  workspaceId: string,
  userId: string,
  role: MemberRole,
) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase
    .from("workspace_members")
    .update({ role })
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function removeWorkspaceMember(workspaceId: string, userId: string) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase
    .from("workspace_members")
    .delete()
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function addProjectMember(projectId: string, userId: string, role: MemberRole) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.from("project_members").insert({
    project_id: projectId,
    role,
    user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }
}

export async function updateProjectMemberRole(projectId: string, userId: string, role: MemberRole) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase
    .from("project_members")
    .update({ role })
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function removeProjectMember(projectId: string, userId: string) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase
    .from("project_members")
    .delete()
    .eq("project_id", projectId)
    .eq("user_id", userId);

  if (error) {
    throw new Error(error.message);
  }
}

export async function deleteProject(projectId: string) {
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .select("id");

  if (error) {
    throw new Error(error.message);
  }

  if (!data || data.length === 0) {
    throw new Error("O projeto nao foi excluido. Verifique a policy de delete no Supabase.");
  }
}

export async function saveGoal(values: GoalFormValues) {
  const supabase = getSupabaseBrowserClient();
  const payload = {
    baseline_value: Number(values.baseline_value),
    board_id: values.board_id || null,
    category: values.category,
    current_value: Number(values.current_value),
    description: values.description || null,
    direction: values.direction,
    due_date: values.due_date || null,
    folder_id: values.folder_id || null,
    metric_name: values.metric_name,
    owner_id: values.owner_id || null,
    project_id: values.project_id,
    start_date: values.start_date || null,
    target_value: Number(values.target_value),
    title: values.title,
    unit: values.unit || "un",
  };

  const query = values.id
    ? supabase.from("goals").update(payload).eq("id", values.id)
    : supabase.from("goals").insert(payload);

  const { error } = await query;

  if (error) throw new Error(error.message);
}

export async function deleteGoal(goalId: string) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.from("goals").delete().eq("id", goalId);

  if (error) throw new Error(error.message);
}

export async function toggleChecklistItem(itemId: string, isDone: boolean) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase
    .from("checklist_items")
    .update({ is_done: isDone })
    .eq("id", itemId);

  if (error) throw new Error(error.message);
}

async function resolveLabels(projectId: string, rawLabels: string[]) {
  const supabase = getSupabaseBrowserClient();
  const names = rawLabels.map((label) => label.trim()).filter(Boolean);

  if (names.length === 0) {
    return [];
  }

  const { data: existing, error: fetchError } = await supabase
    .from("card_labels")
    .select("*")
    .eq("project_id", projectId)
    .in("name", names);

  if (fetchError) throw new Error(fetchError.message);

  const existingNames = new Set((existing ?? []).map((item) => item.name));
  const missing = names.filter((name) => !existingNames.has(name));

  if (missing.length > 0) {
    const { error: insertError } = await supabase.from("card_labels").insert(
      missing.map((name, index) => ({
        color: LABEL_COLORS[index % LABEL_COLORS.length],
        name,
        project_id: projectId,
      })),
    );

    if (insertError) throw new Error(insertError.message);
  }

  const { data: resolved, error: resolvedError } = await supabase
    .from("card_labels")
    .select("*")
    .eq("project_id", projectId)
    .in("name", names);

  if (resolvedError) throw new Error(resolvedError.message);

  return resolved ?? [];
}

export async function saveCard(values: CardFormValues, reporterId: string, completedAt?: string | null) {
  const supabase = getSupabaseBrowserClient();
  const payload = {
    assignee_id: values.assignee_id || null,
    board_id: values.board_id,
    completed_at: completedAt ?? null,
    description: values.description || null,
    due_date: values.due_date || null,
    list_id: values.list_id,
    priority: values.priority,
    project_id: values.project_id,
    reporter_id: reporterId,
    start_date: values.start_date || null,
    title: values.title,
  };

  const { data: card, error } = values.id
    ? await supabase.from("cards").update(payload).eq("id", values.id).select("*").single()
    : await supabase
        .from("cards")
        .insert({
          ...payload,
          position: Date.now(),
        })
        .select("*")
        .single();

  if (error) throw new Error(error.message);

  const cardId = card.id;

  let labels: Awaited<ReturnType<typeof resolveLabels>> = [];

  try {
    labels = await resolveLabels(
      values.project_id,
      values.labels.split(",").map((label) => label.trim()),
    );
  } catch (labelsError) {
    console.error("Nao foi possivel sincronizar etiquetas do card.", labelsError);
  }

  const { error: deleteLinksError } = await supabase
    .from("card_label_links")
    .delete()
    .eq("card_id", cardId);

  if (deleteLinksError) throw new Error(deleteLinksError.message);

  if (labels.length > 0) {
    const { error: insertLinksError } = await supabase.from("card_label_links").insert(
      labels.map((label) => ({
        card_id: cardId,
        label_id: label.id,
        project_id: values.project_id,
      })),
    );

    if (insertLinksError) throw new Error(insertLinksError.message);
  }

  const { error: deleteChecklistError } = await supabase
    .from("checklist_items")
    .delete()
    .eq("card_id", cardId);

  if (deleteChecklistError) throw new Error(deleteChecklistError.message);

  const filteredChecklist = values.checklist.filter((item) => item.title.trim());

  if (filteredChecklist.length > 0) {
    const { error: checklistError } = await supabase.from("checklist_items").insert(
      filteredChecklist.map((item, index) => ({
        card_id: cardId,
        is_done: item.is_done,
        position: index + 1,
        project_id: values.project_id,
        title: item.title,
      })),
    );

    if (checklistError) throw new Error(checklistError.message);
  }

  return card.id;
}

export async function moveCard(params: {
  boardId: string;
  cardId: string;
  completedAt: string | null;
  listId: string;
  position: number;
}) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase
    .from("cards")
    .update({
      board_id: params.boardId,
      completed_at: params.completedAt,
      list_id: params.listId,
      position: params.position,
    })
    .eq("id", params.cardId);

  if (error) throw new Error(error.message);
}

export async function deleteCard(cardId: string) {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.from("cards").delete().eq("id", cardId);

  if (error) throw new Error(error.message);
}

export function deriveCompletedAt(listName: string) {
  return isDoneList(listName) ? new Date().toISOString() : null;
}
