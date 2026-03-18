"use client";

import { create } from "zustand";

type WorkspaceFilters = {
  assigneeId: string;
  dueState: "all" | "overdue" | "upcoming";
  priority: "all" | "low" | "medium" | "high" | "urgent";
  search: string;
  status: string;
};

type WorkspaceStore = {
  activeBoardId: string;
  activeProjectId: string;
  activeWorkspaceId: string;
  filters: WorkspaceFilters;
  resetFilters: () => void;
  setActiveBoardId: (activeBoardId: string) => void;
  setActiveProjectId: (activeProjectId: string) => void;
  setActiveWorkspaceId: (activeWorkspaceId: string) => void;
  setFilter: <K extends keyof WorkspaceFilters>(key: K, value: WorkspaceFilters[K]) => void;
};

const initialFilters: WorkspaceFilters = {
  assigneeId: "all",
  dueState: "all",
  priority: "all",
  search: "",
  status: "all",
};

export const useWorkspaceStore = create<WorkspaceStore>((set) => ({
  activeBoardId: "",
  activeProjectId: "",
  activeWorkspaceId: "",
  filters: initialFilters,
  resetFilters: () => set({ filters: initialFilters }),
  setActiveBoardId: (activeBoardId) => set({ activeBoardId }),
  setActiveProjectId: (activeProjectId) => set({ activeProjectId, activeBoardId: "" }),
  setActiveWorkspaceId: (activeWorkspaceId) =>
    set({ activeWorkspaceId, activeBoardId: "", activeProjectId: "" }),
  setFilter: (key, value) =>
    set((state) => ({
      filters: {
        ...state.filters,
        [key]: value,
      },
    })),
}));
