"use client";

import { Building2, Folder, FolderKanban, LogOut, Plus, ShieldCheck, Target } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, initials } from "@/lib/utils";
import type { Profile, ProjectOverview, WorkspaceOverview } from "@/types/app";

type ProjectSidebarProps = {
  activeBoardId: string;
  activeProjectId: string;
  activeWorkspaceId: string;
  canCreateProject: boolean;
  canManageWorkspace: boolean;
  onCreateProject: () => void;
  onCreateWorkspace: () => void;
  onManageWorkspace: () => void;
  onSelectBoard: (boardId: string) => void;
  onSelectProject: (projectId: string) => void;
  onSelectWorkspace: (workspaceId: string) => void;
  onSignOut: () => void;
  profile: Profile;
  projects: ProjectOverview[];
  workspaces: WorkspaceOverview[];
};

export function ProjectSidebar({
  activeBoardId,
  activeProjectId,
  activeWorkspaceId,
  canCreateProject,
  canManageWorkspace,
  onCreateProject,
  onCreateWorkspace,
  onManageWorkspace,
  onSelectBoard,
  onSelectProject,
  onSelectWorkspace,
  onSignOut,
  profile,
  projects,
  workspaces,
}: ProjectSidebarProps) {
  const activeWorkspace = workspaces.find((workspace) => workspace.id === activeWorkspaceId) ?? null;

  return (
    <aside className="glass-ring overflow-hidden rounded-[32px] p-4 sm:p-5 lg:sticky lg:top-6 lg:h-[calc(100vh-3rem)]">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-400/15 text-sm font-semibold text-cyan-100">
          {profile.avatar_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt={profile.full_name}
              className="h-full w-full rounded-2xl object-cover"
              src={profile.avatar_url}
            />
          ) : (
            initials(profile.full_name)
          )}
        </div>

        <div className="min-w-0">
          <p className="truncate font-semibold text-white">{profile.full_name}</p>
          <p className="truncate text-sm text-slate-400">{profile.email}</p>
        </div>
      </div>

      <div className="mt-6 grid gap-3">
        <Button className="w-full justify-between" onClick={onCreateWorkspace} variant="secondary">
          Novo workspace
          <Plus size={16} />
        </Button>
        <Button
          className="w-full justify-between"
          disabled={!activeWorkspaceId || !canCreateProject}
          onClick={onCreateProject}
        >
          Novo projeto
          <Plus size={16} />
        </Button>
        <Button
          className="w-full justify-between"
          disabled={!activeWorkspace || !canManageWorkspace}
          onClick={onManageWorkspace}
          variant="outline"
        >
          Acessos do workspace
          <ShieldCheck size={16} />
        </Button>
        <Button className="w-full justify-between" onClick={onSignOut} variant="outline">
          Sair
          <LogOut size={16} />
        </Button>
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
            Workspace
          </p>
          <Badge>{workspaces.length}</Badge>
        </div>

        <div className="mt-4 space-y-3">
          {workspaces.map((workspace) => {
            const isActiveWorkspace = workspace.id === activeWorkspaceId;

            return (
              <button
                className={cn(
                  "w-full rounded-[24px] border border-white/10 bg-slate-950/45 p-4 text-left transition",
                  isActiveWorkspace && "border-cyan-400/35 bg-cyan-400/10",
                )}
                key={workspace.id}
                onClick={() => onSelectWorkspace(workspace.id)}
                type="button"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: workspace.color }} />
                      <p className="truncate font-semibold text-white">{workspace.name}</p>
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-400">
                      {workspace.description || "Workspace sem descricao adicionada."}
                    </p>
                  </div>
                  <Badge>{workspace.members.length}</Badge>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
            Projetos do workspace
          </p>
          <Badge>{projects.length}</Badge>
        </div>

        <div className="scrollbar-thin mt-4 space-y-3 overflow-y-auto pr-1 lg:max-h-[calc(100vh-18rem)]">
          {projects.map((project) => {
            const isActive = project.id === activeProjectId;
            const folderGroups =
              project.folders.length > 0
                ? project.folders.map((folder) => ({
                    boards: project.boards.filter((board) => board.folder_id === folder.id),
                    folder,
                  }))
                : [
                    {
                      boards: project.boards,
                      folder: null,
                    },
                  ];

            return (
              <div
                className={cn(
                  "rounded-[26px] border border-white/8 bg-slate-950/45 p-4 transition",
                  isActive && "border-cyan-400/35 bg-cyan-400/10",
                )}
                key={project.id}
              >
                <button
                  className="w-full text-left"
                  onClick={() => onSelectProject(project.id)}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="mt-1 h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: project.color }}
                        />
                        <p className="font-semibold text-white">{project.name}</p>
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-400">
                        {project.description || "Projeto sem descricao adicionada."}
                      </p>
                    </div>

                    <Badge>{project.members.length}</Badge>
                  </div>
                </button>

                <div className="mt-4 space-y-3">
                  {folderGroups.map(({ boards, folder }) => (
                    <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-2.5" key={folder?.id ?? "sem-pasta"}>
                      {folder ? (
                        <div className="mb-2 flex items-center justify-between gap-2 px-2">
                          <span className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold tracking-[0.08em] text-slate-300 uppercase">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: folder.color }}
                            />
                            <Folder size={13} />
                            <span className="truncate">{folder.name}</span>
                          </span>
                          <Badge>{boards.length}</Badge>
                        </div>
                      ) : null}

                      <div className="space-y-2">
                        {boards.map((board) => (
                          <button
                            className={cn(
                              "flex w-full items-center justify-between rounded-2xl px-3 py-2 text-sm transition",
                              board.id === activeBoardId && isActive
                                ? "bg-white/10 text-white"
                                : "text-slate-400 hover:bg-white/5 hover:text-slate-100",
                            )}
                            key={board.id}
                            onClick={() => {
                              onSelectProject(project.id);
                              onSelectBoard(board.id);
                            }}
                            type="button"
                          >
                            <span className="inline-flex min-w-0 items-center gap-2">
                              <FolderKanban size={15} />
                              <span className="truncate">{board.name}</span>
                            </span>
                            {board.is_default ? <Badge>Default</Badge> : null}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-6 rounded-[24px] border border-white/10 bg-gradient-to-br from-cyan-400/12 to-transparent p-4">
        <div className="flex items-center gap-2 text-cyan-100">
          <Target size={16} />
          <span className="text-sm font-semibold">
            {activeWorkspace ? `Workspace: ${activeWorkspace.name}` : "Estrutura multi-time"}
          </span>
        </div>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          Combine membros, projetos e niveis de acesso em uma unica operacao.
        </p>
        <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
          <Building2 size={14} />
          Controle de acesso por workspace e por projeto
        </div>
      </div>
    </aside>
  );
}
