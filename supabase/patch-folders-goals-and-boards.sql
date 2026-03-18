create table if not exists public.project_folders (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  description text,
  color text not null default '#38bdf8',
  position integer not null default 1,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (project_id, name)
);

alter table public.boards add column if not exists folder_id uuid;
alter table public.goals add column if not exists folder_id uuid;
alter table public.goals add column if not exists board_id uuid;
alter table public.goals add column if not exists category text not null default 'Operacional';
alter table public.goals add column if not exists metric_name text not null default '';
alter table public.goals add column if not exists direction text not null default 'increase';
alter table public.goals add column if not exists baseline_value numeric not null default 0;
alter table public.goals add column if not exists start_date date;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'boards_folder_id_fkey'
  ) then
    alter table public.boards
      add constraint boards_folder_id_fkey
      foreign key (folder_id) references public.project_folders (id) on delete set null;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'goals_folder_id_fkey'
  ) then
    alter table public.goals
      add constraint goals_folder_id_fkey
      foreign key (folder_id) references public.project_folders (id) on delete set null;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'goals_board_id_fkey'
  ) then
    alter table public.goals
      add constraint goals_board_id_fkey
      foreign key (board_id) references public.boards (id) on delete set null;
  end if;
end $$;

create or replace function public.sync_board_folder_scope()
returns trigger
language plpgsql
as $$
declare
  project_ref uuid;
begin
  if new.folder_id is null then
    return new;
  end if;

  select project_id into project_ref
  from public.project_folders
  where id = new.folder_id;

  if project_ref is null then
    raise exception 'Folder % not found', new.folder_id;
  end if;

  new.project_id = project_ref;
  return new;
end;
$$;

create or replace function public.sync_goal_scope()
returns trigger
language plpgsql
as $$
declare
  board_project_ref uuid;
  board_folder_ref uuid;
  folder_project_ref uuid;
begin
  if new.board_id is not null then
    select project_id, folder_id
    into board_project_ref, board_folder_ref
    from public.boards
    where id = new.board_id;

    if board_project_ref is null then
      raise exception 'Board % not found', new.board_id;
    end if;

    new.project_id = board_project_ref;
    new.folder_id = coalesce(new.folder_id, board_folder_ref);
  end if;

  if new.folder_id is not null then
    select project_id
    into folder_project_ref
    from public.project_folders
    where id = new.folder_id;

    if folder_project_ref is null then
      raise exception 'Folder % not found', new.folder_id;
    end if;

    new.project_id = folder_project_ref;
  end if;

  return new;
end;
$$;

drop trigger if exists set_project_folders_updated_at on public.project_folders;
create trigger set_project_folders_updated_at
before update on public.project_folders
for each row execute function public.set_updated_at();

drop trigger if exists sync_boards_folder_scope on public.boards;
create trigger sync_boards_folder_scope
before insert or update on public.boards
for each row execute function public.sync_board_folder_scope();

drop trigger if exists sync_goals_scope on public.goals;
create trigger sync_goals_scope
before insert or update on public.goals
for each row execute function public.sync_goal_scope();

insert into public.project_folders (project_id, name, description, color, position)
select p.id, 'Operacao principal', 'Pasta padrao criada automaticamente', p.color, 1
from public.projects p
where not exists (
  select 1
  from public.project_folders pf
  where pf.project_id = p.id
)
on conflict (project_id, name) do nothing;

update public.boards b
set folder_id = (
  select pf.id
  from public.project_folders pf
  where pf.project_id = b.project_id
  order by pf.position asc, pf.created_at asc
  limit 1
)
where b.folder_id is null;

update public.goals g
set folder_id = coalesce(g.folder_id, b.folder_id)
from public.boards b
where g.board_id = b.id
  and (g.folder_id is null or g.folder_id <> b.folder_id);

create index if not exists idx_project_folders_project_position on public.project_folders (project_id, position);
create index if not exists idx_boards_folder_position on public.boards (folder_id, position);
create index if not exists idx_goals_folder on public.goals (folder_id);
create index if not exists idx_goals_board on public.goals (board_id);

alter table public.project_folders enable row level security;

drop policy if exists "project_folders_select_members" on public.project_folders;
create policy "project_folders_select_members"
on public.project_folders
for select
to authenticated
using (public.is_project_member(project_id));

drop policy if exists "project_folders_write_members" on public.project_folders;
create policy "project_folders_write_members"
on public.project_folders
for all
to authenticated
using (public.has_project_write_access(project_id))
with check (public.has_project_write_access(project_id));
