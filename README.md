# Pulse Projects

Sistema SaaS de gestao de projetos inspirado em Trello e ClickUp, construido com Next.js, TypeScript, Tailwind CSS, React Query, Zustand e Supabase.

## O que esta pronto

- Autenticacao com Supabase Auth
- Perfil de usuario sincronizado automaticamente
- Dashboard com:
  - projetos ativos
  - tarefas concluidas
  - tarefas atrasadas
  - tarefas com vencimento nos proximos 7 dias
  - distribuicao por status
  - carga por responsavel
  - painel de metas
- Workspace com:
  - multiplos projetos
  - multiplos boards por projeto
  - listas customizaveis por board
  - cards com prioridade, responsavel, datas, etiquetas e checklist
  - drag-and-drop entre listas
  - filtros por status, responsavel, prioridade, prazo e busca textual
- Schema SQL completo para Supabase com:
  - tabelas
  - relacionamentos
  - triggers
  - RLS policies
  - indices

## Stack

- Next.js 16
- React 19
- Tailwind CSS 4
- @supabase/supabase-js
- @tanstack/react-query
- Zustand
- dnd-kit
- Recharts
- Sonner

## Setup local

1. Instale dependencias:

```bash
npm install
```

2. Copie o arquivo de ambiente:

```bash
cp .env.example .env.local
```

3. Preencha:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

4. No Supabase, execute o SQL de [`supabase/schema.sql`](./supabase/schema.sql)

5. Rode a aplicacao:

```bash
npm run dev
```

6. Acesse [http://localhost:3000](http://localhost:3000)

## Provisionamento do banco

O arquivo [`supabase/schema.sql`](./supabase/schema.sql) cria:

- `profiles`
- `projects`
- `project_members`
- `boards`
- `board_lists`
- `cards`
- `card_labels`
- `card_label_links`
- `checklist_items`
- `goals`

Tambem inclui:

- trigger para criar/atualizar perfil a partir de `auth.users`
- triggers para sincronizar `project_id` nas tabelas filhas
- politicas RLS por membro do projeto
- acesso de escrita para `owner`, `admin` e `member`

## Observacao sobre MCP

Nesta sessao do agente, os MCPs de Stitch e Supabase nao estavam disponiveis. Por isso, a estrutura frontend foi inicializada localmente e o schema SQL foi entregue pronto para ser aplicado no projeto Supabase que voce criar.
