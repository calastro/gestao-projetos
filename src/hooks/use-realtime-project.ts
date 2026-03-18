"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { getSupabaseBrowserClient, hasSupabaseEnv } from "@/lib/supabase/client";

export function useRealtimeProject(projectId?: string) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!projectId || !hasSupabaseEnv()) {
      return;
    }

    const supabase = getSupabaseBrowserClient();
    const channel = supabase
      .channel(`project:${projectId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          filter: `project_id=eq.${projectId}`,
          schema: "public",
          table: "cards",
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["workspace", projectId] });
          void queryClient.invalidateQueries({ queryKey: ["portfolio"] });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          filter: `project_id=eq.${projectId}`,
          schema: "public",
          table: "goals",
        },
        () => {
          void queryClient.invalidateQueries({ queryKey: ["workspace", projectId] });
          void queryClient.invalidateQueries({ queryKey: ["portfolio"] });
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [projectId, queryClient]);
}
