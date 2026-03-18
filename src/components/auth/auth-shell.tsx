"use client";

import { ArrowRight, ChartNoAxesCombined, FolderKanban, Target } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { CardShell } from "@/components/ui/card-shell";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { hasSupabaseEnv } from "@/lib/supabase/client";
import { signInWithPassword, signUpWithPassword } from "@/services/auth-service";
import { useAuth } from "@/hooks/use-auth";

const highlights = [
  {
    description: "Organize sprints, backlog, prioridades e cards arrastaveis em um fluxo unico.",
    icon: FolderKanban,
    title: "Boards multiplos por projeto",
  },
  {
    description: "Acompanhe progresso, atrasos, metas e carga por responsavel em tempo real.",
    icon: ChartNoAxesCombined,
    title: "Dashboard executivo",
  },
  {
    description: "Cadastre metas com alvo, valor atual, prazo e ownership bem definidos.",
    icon: Target,
    title: "Gestao orientada a metas",
  },
];

export function AuthShell() {
  const router = useRouter();
  const { error, loading, user } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [form, setForm] = useState({
    email: "",
    fullName: "",
    password: "",
  });
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace("/workspace");
    }
  }, [router, user]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!hasSupabaseEnv()) {
      toast.error("Configure o arquivo .env.local antes de autenticar.");
      return;
    }

    setPending(true);

    try {
      if (mode === "login") {
        await signInWithPassword(form.email, form.password);
        toast.success("Login realizado com sucesso.");
        router.replace("/workspace");
      } else {
        await signUpWithPassword(form.email, form.password, form.fullName);
        toast.success("Conta criada. Se o projeto exigir, confirme o email antes do login.");
        setMode("login");
      }
    } catch (submitError) {
      toast.error(submitError instanceof Error ? submitError.message : "Nao foi possivel autenticar.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="relative mx-auto min-h-screen max-w-7xl px-6 py-10 lg:px-10">
      <section className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="flex min-h-[680px] flex-col justify-between rounded-[36px] border border-white/10 bg-slate-950/60 p-8 shadow-[0_32px_120px_-50px_rgba(14,165,233,0.45)] backdrop-blur lg:p-10">
          <div className="space-y-8">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/10 px-4 py-2 text-xs font-semibold tracking-[0.24em] text-cyan-200 uppercase">
              Pulse Projects
            </div>

            <div className="max-w-2xl space-y-6">
              <h1 className="font-mono text-4xl leading-tight font-semibold text-white sm:text-5xl lg:text-6xl">
                Gerencie projetos, metas e execucao sem perder contexto.
              </h1>
              <p className="max-w-xl text-base leading-8 text-slate-300 sm:text-lg">
                Um workspace com leitura executiva e operacao diaria no mesmo lugar: dashboard,
                boards Kanban, metas, prazos e membros conectados via Supabase.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {highlights.map(({ description, icon: Icon, title }) => (
              <CardShell className="rounded-[24px] bg-slate-900/60 p-4" key={title}>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-400/12 text-cyan-300">
                  <Icon size={20} />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-white">{title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
              </CardShell>
            ))}
          </div>
        </div>

        <CardShell className="flex min-h-[680px] flex-col justify-between rounded-[36px] p-6 lg:p-8">
          <div className="space-y-3">
            <p className="text-sm font-medium tracking-[0.2em] text-cyan-200 uppercase">
              Acesso
            </p>
            <h2 className="font-mono text-3xl font-semibold text-white">
              Entre para abrir o workspace.
            </h2>
            <p className="text-sm leading-7 text-slate-400">
              Use email e senha do Supabase Auth. O schema SQL deste projeto cria perfil, RLS e
              relacionamentos automaticamente.
            </p>
          </div>

          <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
            {mode === "signup" ? (
              <label className="block space-y-2">
                <span className="text-sm text-slate-300">Nome completo</span>
                <Input
                  onChange={(event) => setForm((state) => ({ ...state, fullName: event.target.value }))}
                  placeholder="Seu nome"
                  required
                  value={form.fullName}
                />
              </label>
            ) : null}

            <label className="block space-y-2">
              <span className="text-sm text-slate-300">Email</span>
              <Input
                onChange={(event) => setForm((state) => ({ ...state, email: event.target.value }))}
                placeholder="voce@empresa.com"
                required
                type="email"
                value={form.email}
              />
            </label>

            <label className="block space-y-2">
              <span className="text-sm text-slate-300">Senha</span>
              <Input
                minLength={6}
                onChange={(event) => setForm((state) => ({ ...state, password: event.target.value }))}
                placeholder="Minimo de 6 caracteres"
                required
                type="password"
                value={form.password}
              />
            </label>

            {error ? (
              <div className="rounded-2xl border border-amber-300/20 bg-amber-400/10 p-4 text-sm leading-6 text-amber-100">
                {error}
              </div>
            ) : null}

            <Button className="w-full gap-2" disabled={pending || loading} type="submit">
              {pending ? <Spinner /> : null}
              {mode === "login" ? "Entrar" : "Criar conta"}
            </Button>
          </form>

          <div className="space-y-4">
            <button
              className="text-sm text-slate-300 transition hover:text-white"
              onClick={() => setMode((state) => (state === "login" ? "signup" : "login"))}
              type="button"
            >
              {mode === "login" ? "Nao tem conta? Criar acesso" : "Ja possui conta? Fazer login"}
            </button>

            <div className="rounded-[28px] border border-white/10 bg-white/5 p-5">
              <p className="text-sm text-slate-300">
                Projeto pronto para rodar localmente com `npm run dev`.
              </p>
              <Link
                className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-cyan-200"
                href="/workspace"
              >
                Abrir workspace
                <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </CardShell>
      </section>
    </main>
  );
}
