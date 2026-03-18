"use client";

import { FolderLock, Trash2, Users, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { MemberRole, ProjectOverview, WorkspaceMember } from "@/types/app";

type ProjectAccessDialogProps = {
  canManage: boolean;
  onAddMember: (userId: string, role: MemberRole) => Promise<void>;
  onClose: () => void;
  onRemoveMember: (userId: string) => Promise<void>;
  onUpdateRole: (userId: string, role: MemberRole) => Promise<void>;
  open: boolean;
  project: ProjectOverview | null;
  workspaceMembers: WorkspaceMember[];
};

const ROLE_OPTIONS: Array<{ label: string; value: MemberRole }> = [
  { label: "Owner", value: "owner" },
  { label: "Admin", value: "admin" },
  { label: "Editar", value: "member" },
  { label: "Visualizar", value: "viewer" },
];

export function ProjectAccessDialog({
  canManage,
  onAddMember,
  onClose,
  onRemoveMember,
  onUpdateRole,
  open,
  project,
  workspaceMembers,
}: ProjectAccessDialogProps) {
  const [candidateId, setCandidateId] = useState("");
  const [candidateRole, setCandidateRole] = useState<MemberRole>("member");
  const [pending, setPending] = useState(false);

  const availableMembers = useMemo(() => {
    if (!project) {
      return [];
    }

    return workspaceMembers.filter(
      (member) => !project.members.some((projectMember) => projectMember.user.id === member.user.id),
    );
  }, [project, workspaceMembers]);

  if (!open || !project) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/75 p-3 backdrop-blur md:items-center md:p-5">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[32px] border border-white/10 bg-slate-900 shadow-[0_30px_120px_-45px_rgba(14,165,233,0.6)]">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-5 md:px-6">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.18em] text-slate-400 uppercase">
              <FolderLock size={14} />
              Projeto
            </p>
            <h3 className="font-mono text-2xl font-semibold text-white">Acessos do projeto</h3>
            <p className="text-sm leading-6 text-slate-400">
              Defina quem pode apenas visualizar e quem pode administrar a execucao.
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

        <div className="scrollbar-thin min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 md:px-6">
          <div className="rounded-[28px] border border-white/10 bg-slate-950/35 p-4">
            <p className="font-semibold text-white">{project.name}</p>
            <p className="mt-1 text-sm text-slate-400">
              {project.description || "Projeto sem descricao adicionada."}
            </p>
            {!canManage ? (
              <p className="mt-3 text-sm text-amber-200">
                Seu acesso neste projeto e apenas de visualizacao.
              </p>
            ) : null}
          </div>

          <form
            className="grid gap-4 rounded-[28px] border border-white/10 bg-slate-950/35 p-4 lg:grid-cols-[minmax(0,1.2fr)_220px_auto]"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!candidateId) {
                return;
              }

              setPending(true);

              try {
                await onAddMember(candidateId, candidateRole);
                setCandidateId("");
                setCandidateRole("member");
              } finally {
                setPending(false);
              }
            }}
          >
            <label className="space-y-2">
              <span className="text-sm text-slate-300">Membro do workspace</span>
              <select
                className="h-11 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none"
                disabled={!canManage || pending}
                onChange={(event) => setCandidateId(event.target.value)}
                value={candidateId}
              >
                <option value="">Selecione</option>
                {availableMembers.map((member) => (
                  <option key={member.user.id} value={member.user.id}>
                    {member.user.full_name} · {member.user.email}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-2">
              <span className="text-sm text-slate-300">Role no projeto</span>
              <select
                className="h-11 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none"
                disabled={!canManage || pending}
                onChange={(event) => setCandidateRole(event.target.value as MemberRole)}
                value={candidateRole}
              >
                {ROLE_OPTIONS.filter((option) => option.value !== "owner").map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end">
              <Button className="w-full gap-2" disabled={!canManage || pending || !candidateId} type="submit">
                {pending ? <Spinner /> : null}
                Adicionar
              </Button>
            </div>
          </form>

          <div className="space-y-3">
            {project.members.map((member) => (
              <div
                className="flex flex-col gap-3 rounded-[26px] border border-white/10 bg-white/5 p-4 lg:flex-row lg:items-center lg:justify-between"
                key={member.user.id}
              >
                <div className="min-w-0">
                  <p className="font-semibold text-white">{member.user.full_name}</p>
                  <p className="truncate text-sm text-slate-400">{member.user.email}</p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300">
                    <Users size={13} />
                    Projeto
                  </div>
                  <select
                    className="h-11 min-w-[150px] rounded-2xl border border-white/10 bg-slate-950/60 px-4 text-sm text-slate-100 outline-none"
                    disabled={!canManage || member.role === "owner" || pending}
                    onChange={async (event) => {
                      setPending(true);

                      try {
                        await onUpdateRole(member.user.id, event.target.value as MemberRole);
                      } finally {
                        setPending(false);
                      }
                    }}
                    value={member.role}
                  >
                    {ROLE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {member.role === "owner" ? null : (
                    <Button
                      className="gap-2"
                      disabled={!canManage || pending}
                      onClick={async () => {
                        setPending(true);

                        try {
                          await onRemoveMember(member.user.id);
                        } finally {
                          setPending(false);
                        }
                      }}
                      variant="danger"
                    >
                      <Trash2 size={15} />
                      Remover
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
