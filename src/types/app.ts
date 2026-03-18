export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Profile = {
  avatar_url: string | null;
  email: string;
  full_name: string;
  id: string;
  updated_at?: string;
};

export type MemberRole = "owner" | "admin" | "member" | "viewer";

export type Workspace = {
  color: string;
  created_at: string;
  description: string | null;
  id: string;
  name: string;
  owner_id: string;
  updated_at: string;
};

export type WorkspaceMember = {
  role: MemberRole;
  user: Profile;
  workspace_id: string;
};

export type Project = {
  color: string;
  created_at: string;
  description: string | null;
  id: string;
  name: string;
  owner_id: string;
  status: "active" | "archived" | "on_hold";
  updated_at: string;
  workspace_id: string;
};

export type ProjectMember = {
  project_id: string;
  role: MemberRole;
  user: Profile;
};

export type ProjectFolder = {
  color: string;
  created_at: string;
  description: string | null;
  id: string;
  name: string;
  position: number;
  project_id: string;
  updated_at: string;
};

export type Board = {
  created_at: string;
  description: string | null;
  folder_id: string | null;
  id: string;
  is_default: boolean;
  name: string;
  position: number;
  project_id: string;
};

export type BoardList = {
  board_id: string;
  color: string;
  id: string;
  name: string;
  position: number;
  project_id: string;
};

export type ChecklistItem = {
  card_id: string;
  id: string;
  is_done: boolean;
  position: number;
  project_id: string;
  title: string;
};

export type Label = {
  color: string;
  id: string;
  name: string;
  project_id: string;
};

export type Card = {
  assignee_id: string | null;
  board_id: string;
  checklist: ChecklistItem[];
  completed_at: string | null;
  created_at: string;
  description: string | null;
  due_date: string | null;
  id: string;
  labels: Label[];
  list_id: string;
  position: number;
  priority: "low" | "medium" | "high" | "urgent";
  project_id: string;
  reporter_id: string | null;
  start_date: string | null;
  title: string;
  updated_at: string;
};

export type Goal = {
  baseline_value: number;
  board_id: string | null;
  category: string;
  created_at: string;
  current_value: number;
  description: string | null;
  direction: "decrease" | "increase" | "maintain";
  due_date: string | null;
  folder_id: string | null;
  id: string;
  metric_name: string;
  owner_id: string | null;
  project_id: string;
  start_date: string | null;
  target_value: number;
  title: string;
  unit: string;
  updated_at: string;
};

export type ProjectOverview = Project & {
  boards: Board[];
  folders: ProjectFolder[];
  members: ProjectMember[];
};

export type WorkspaceOverview = Workspace & {
  members: WorkspaceMember[];
  projects: ProjectOverview[];
};

export type WorkspaceSnapshot = {
  boards: Board[];
  cards: Card[];
  folders: ProjectFolder[];
  goals: Goal[];
  labels: Label[];
  lists: BoardList[];
  members: ProjectMember[];
  project: Project;
};

export type PortfolioSnapshot = {
  cards: Card[];
  folders: ProjectFolder[];
  goals: Goal[];
  lists: BoardList[];
  members: ProjectMember[];
  projects: ProjectOverview[];
  workspaces: WorkspaceOverview[];
};

export type CardFormValues = {
  assignee_id: string;
  board_id: string;
  checklist: Array<{
    id?: string;
    is_done: boolean;
    title: string;
  }>;
  description: string;
  due_date: string;
  id?: string;
  labels: string;
  list_id: string;
  priority: Card["priority"];
  project_id: string;
  start_date: string;
  title: string;
};

export type GoalFormValues = {
  baseline_value: number;
  board_id: string;
  category: string;
  current_value: number;
  description: string;
  direction: Goal["direction"];
  due_date: string;
  folder_id: string;
  id?: string;
  metric_name: string;
  owner_id: string;
  project_id: string;
  start_date: string;
  target_value: number;
  title: string;
  unit: string;
};

export type FolderFormValues = {
  color: string;
  description: string;
  name: string;
  project_id: string;
};

export type ProjectFormValues = {
  color: string;
  description: string;
  name: string;
};

export type WorkspaceFormValues = {
  color: string;
  description: string;
  name: string;
};
