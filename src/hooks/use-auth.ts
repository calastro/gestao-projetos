"use client";

import type { Session, User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";

import { getSupabaseBrowserClient, hasSupabaseEnv } from "@/lib/supabase/client";

type AuthState = {
  error: string | null;
  loading: boolean;
  session: Session | null;
  user: User | null;
};

export function useAuth() {
  const envReady = hasSupabaseEnv();
  const [state, setState] = useState<AuthState>(() =>
    envReady
      ? {
          error: null,
          loading: true,
          session: null,
          user: null,
        }
      : {
          error: "Configure o arquivo .env.local com as credenciais do Supabase para habilitar login e dados reais.",
          loading: false,
          session: null,
          user: null,
        },
  );

  useEffect(() => {
    if (!envReady) {
      return;
    }

    const supabase = getSupabaseBrowserClient();

    async function bootstrap() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      setState({
        error: null,
        loading: false,
        session,
        user: session?.user ?? null,
      });
    }

    void bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setState({
        error: null,
        loading: false,
        session,
        user: session?.user ?? null,
      });
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [envReady]);

  return state;
}
