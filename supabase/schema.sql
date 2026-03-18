create extension if not exists pgcrypto;

do $$
begin
  create type public.project_status as enum ('active', 'archived', 'on_hold');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.member_role as enum ('owner', 'admin', 'member', 'viewer');
exception
  when duplicate_object then null;
end $$;

do $$
begin
  create type public.card_priority as enum ('low', 'medium', 'high', 'urgent');
exception
  when duplicate_object then null;
end $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'novo.usuario'), '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
  set
    email = excluded.email,
    full_name = coalesce(excluded.full_name, public.profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
    updated_at = timezone('utc', now());

  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null default '',
  full_name text not null,
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  color text not null default '#22d3ee',
  status public.project_status not null default 'active',
  owner_id uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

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

create table if not exists public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default timezone('utc', now()),
  unique (project_id, user_id)
);

create table if not exists public.boards (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  folder_id uuid references public.project_folders (id) on delete set null,
  name text not null,
  description text,
  is_default boolean not null default false,
  position integer not null default 1,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.board_lists (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  board_id uuid not null references public.boards (id) on delete cascade,
  name text not null,
  color text not null default '#334155',
  position integer not null default 1,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.cards (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  board_id uuid not null references public.boards (id) on delete cascade,
  list_id uuid not null references public.board_lists (id) on delete cascade,
  title text not null,
  description text,
  priority public.card_priority not null default 'medium',
  assignee_id uuid references public.profiles (id) on delete set null,
  reporter_id uuid references public.profiles (id) on delete set null,
  start_date date,
  due_date date,
  completed_at timestamptz,
  position numeric not null default 1000,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint valid_due_dates check (due_date is null or start_date is null or due_date >= start_date)
);

create table if not exists public.card_labels (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null,
  color text not null default '#22d3ee',
  created_at timestamptz not null default timezone('utc', now()),
  unique (project_id, name)
);

create table if not exists public.card_label_links (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  label_id uuid not null references public.card_labels (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (card_id, label_id)
);

create table if not exists public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  title text not null,
  is_done boolean not null default false,
  position integer not null default 1,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  folder_id uuid references public.project_folders (id) on delete set null,
  board_id uuid references public.boards (id) on delete set null,
  title text not null,
  description text,
  category text not null default 'Operacional',
  metric_name text not null default '',
  direction text not null default 'increase',
  baseline_value numeric not null default 0,
  target_value numeric not null,
  current_value numeric not null default 0,
  unit text not null default 'un',
  start_date date,
  due_date date,
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint positive_target_value check (target_value > 0),
  constraint positive_current_value check (current_value >= 0)
);

create or replace function public.sync_board_list_scope()
returns trigger
language plpgsql
as $$
declare
  project_ref uuid;
begin
  select project_id into project_ref from public.boards where id = new.board_id;

  if project_ref is null then
    raise exception 'Board % not found', new.board_id;
  end if;

  new.project_id = project_ref;
  return new;
end;
$$;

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

create or replace function public.sync_card_scope()
returns trigger
language plpgsql
as $$
declare
  board_ref uuid;
  project_ref uuid;
begin
  select board_id, project_id into board_ref, project_ref
  from public.board_lists
  where id = new.list_id;

  if board_ref is null then
    raise exception 'List % not found', new.list_id;
  end if;

  new.board_id = board_ref;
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

create or replace function public.sync_checklist_scope()
returns trigger
language plpgsql
as $$
declare
  project_ref uuid;
begin
  select project_id into project_ref from public.cards where id = new.card_id;

  if project_ref is null then
    raise exception 'Card % not found', new.card_id;
  end if;

  new.project_id = project_ref;
  return new;
end;
$$;

create or replace function public.sync_card_label_scope()
returns trigger
language plpgsql
as $$
declare
  project_ref uuid;
begin
  select project_id into project_ref from public.cards where id = new.card_id;

  if project_ref is null then
    raise exception 'Card % not found', new.card_id;
  end if;

  new.project_id = project_ref;
  return new;
end;
$$;

create or replace function public.is_project_member(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = project_uuid
      and pm.user_id = auth.uid()
  )
  or exists (
    select 1
    from public.projects p
    where p.id = project_uuid
      and p.owner_id = auth.uid()
  );
$$;

create or replace function public.has_project_write_access(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = project_uuid
      and pm.user_id = auth.uid()
      and pm.role in ('owner', 'admin', 'member')
  )
  or exists (
    select 1
    from public.projects p
    where p.id = project_uuid
      and p.owner_id = auth.uid()
  );
$$;

create or replace function public.is_project_admin(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = project_uuid
      and pm.user_id = auth.uid()
      and pm.role in ('owner', 'admin')
  )
  or exists (
    select 1
    from public.projects p
    where p.id = project_uuid
      and p.owner_id = auth.uid()
  );
$$;

insert into public.project_members (project_id, user_id, role)
select p.id, p.owner_id, 'owner'::public.member_role
from public.projects p
where not exists (
  select 1
  from public.project_members pm
  where pm.project_id = p.id
    and pm.user_id = p.owner_id
)
on conflict (project_id, user_id) do nothing;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_projects_updated_at on public.projects;
create trigger set_projects_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

drop trigger if exists set_project_folders_updated_at on public.project_folders;
create trigger set_project_folders_updated_at
before update on public.project_folders
for each row execute function public.set_updated_at();

drop trigger if exists set_boards_updated_at on public.boards;
create trigger set_boards_updated_at
before update on public.boards
for each row execute function public.set_updated_at();

drop trigger if exists set_board_lists_updated_at on public.board_lists;
create trigger set_board_lists_updated_at
before update on public.board_lists
for each row execute function public.set_updated_at();

drop trigger if exists set_cards_updated_at on public.cards;
create trigger set_cards_updated_at
before update on public.cards
for each row execute function public.set_updated_at();

drop trigger if exists set_checklist_items_updated_at on public.checklist_items;
create trigger set_checklist_items_updated_at
before update on public.checklist_items
for each row execute function public.set_updated_at();

drop trigger if exists set_goals_updated_at on public.goals;
create trigger set_goals_updated_at
before update on public.goals
for each row execute function public.set_updated_at();

drop trigger if exists sync_board_lists_scope on public.board_lists;
create trigger sync_board_lists_scope
before insert or update on public.board_lists
for each row execute function public.sync_board_list_scope();

drop trigger if exists sync_boards_folder_scope on public.boards;
create trigger sync_boards_folder_scope
before insert or update on public.boards
for each row execute function public.sync_board_folder_scope();

drop trigger if exists sync_cards_scope on public.cards;
create trigger sync_cards_scope
before insert or update on public.cards
for each row execute function public.sync_card_scope();

drop trigger if exists sync_goals_scope on public.goals;
create trigger sync_goals_scope
before insert or update on public.goals
for each row execute function public.sync_goal_scope();

drop trigger if exists sync_checklist_items_scope on public.checklist_items;
create trigger sync_checklist_items_scope
before insert or update on public.checklist_items
for each row execute function public.sync_checklist_scope();

drop trigger if exists sync_card_label_links_scope on public.card_label_links;
create trigger sync_card_label_links_scope
before insert or update on public.card_label_links
for each row execute function public.sync_card_label_scope();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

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

create index if not exists idx_profiles_email on public.profiles (email);
create index if not exists idx_projects_owner on public.projects (owner_id);
create index if not exists idx_projects_status on public.projects (status);
create index if not exists idx_project_folders_project_position on public.project_folders (project_id, position);
create index if not exists idx_project_members_user on public.project_members (user_id);
create index if not exists idx_project_members_project on public.project_members (project_id);
create index if not exists idx_boards_project_position on public.boards (project_id, position);
create index if not exists idx_boards_folder_position on public.boards (folder_id, position);
create index if not exists idx_board_lists_project_board_position on public.board_lists (project_id, board_id, position);
create index if not exists idx_cards_project_board_list_position on public.cards (project_id, board_id, list_id, position);
create index if not exists idx_cards_assignee on public.cards (assignee_id);
create index if not exists idx_cards_due_date on public.cards (due_date);
create index if not exists idx_cards_priority on public.cards (priority);
create index if not exists idx_card_label_links_project on public.card_label_links (project_id);
create index if not exists idx_checklist_items_card_position on public.checklist_items (card_id, position);
create index if not exists idx_goals_project_due_date on public.goals (project_id, due_date);
create index if not exists idx_goals_folder on public.goals (folder_id);
create index if not exists idx_goals_board on public.goals (board_id);

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_folders enable row level security;
alter table public.project_members enable row level security;
alter table public.boards enable row level security;
alter table public.board_lists enable row level security;
alter table public.cards enable row level security;
alter table public.card_labels enable row level security;
alter table public.card_label_links enable row level security;
alter table public.checklist_items enable row level security;
alter table public.goals enable row level security;

drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
on public.profiles
for select
to authenticated
using (true);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
on public.profiles
for insert
to authenticated
with check (auth.uid() = id);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self"
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "projects_select_members" on public.projects;
create policy "projects_select_members"
on public.projects
for select
to authenticated
using (public.is_project_member(id) or owner_id = auth.uid());

drop policy if exists "projects_insert_owner" on public.projects;
create policy "projects_insert_owner"
on public.projects
for insert
to authenticated
with check (auth.uid() = owner_id);

drop policy if exists "projects_update_admins" on public.projects;
create policy "projects_update_admins"
on public.projects
for update
to authenticated
using (public.is_project_admin(id))
with check (public.is_project_admin(id));

drop policy if exists "projects_delete_owner" on public.projects;
create policy "projects_delete_owner"
on public.projects
for delete
to authenticated
using (
  owner_id = auth.uid()
  or
  exists (
    select 1
    from public.project_members pm
    where pm.project_id = id
      and pm.user_id = auth.uid()
      and pm.role = 'owner'
  )
);

drop policy if exists "project_members_select_members" on public.project_members;
create policy "project_members_select_members"
on public.project_members
for select
to authenticated
using (public.is_project_member(project_id));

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

drop policy if exists "project_members_insert_admins" on public.project_members;
create policy "project_members_insert_admins"
on public.project_members
for insert
to authenticated
with check (public.is_project_admin(project_id));

drop policy if exists "project_members_update_admins" on public.project_members;
create policy "project_members_update_admins"
on public.project_members
for update
to authenticated
using (public.is_project_admin(project_id))
with check (public.is_project_admin(project_id));

drop policy if exists "project_members_delete_admins" on public.project_members;
create policy "project_members_delete_admins"
on public.project_members
for delete
to authenticated
using (public.is_project_admin(project_id));

drop policy if exists "boards_select_members" on public.boards;
create policy "boards_select_members"
on public.boards
for select
to authenticated
using (public.is_project_member(project_id));

drop policy if exists "boards_write_members" on public.boards;
create policy "boards_write_members"
on public.boards
for all
to authenticated
using (public.has_project_write_access(project_id))
with check (public.has_project_write_access(project_id));

drop policy if exists "board_lists_select_members" on public.board_lists;
create policy "board_lists_select_members"
on public.board_lists
for select
to authenticated
using (public.is_project_member(project_id));

drop policy if exists "board_lists_write_members" on public.board_lists;
create policy "board_lists_write_members"
on public.board_lists
for all
to authenticated
using (public.has_project_write_access(project_id))
with check (public.has_project_write_access(project_id));

drop policy if exists "cards_select_members" on public.cards;
create policy "cards_select_members"
on public.cards
for select
to authenticated
using (public.is_project_member(project_id));

drop policy if exists "cards_write_members" on public.cards;
create policy "cards_write_members"
on public.cards
for all
to authenticated
using (public.has_project_write_access(project_id))
with check (public.has_project_write_access(project_id));

drop policy if exists "card_labels_select_members" on public.card_labels;
create policy "card_labels_select_members"
on public.card_labels
for select
to authenticated
using (public.is_project_member(project_id));

drop policy if exists "card_labels_write_members" on public.card_labels;
create policy "card_labels_write_members"
on public.card_labels
for all
to authenticated
using (public.has_project_write_access(project_id))
with check (public.has_project_write_access(project_id));

drop policy if exists "card_label_links_select_members" on public.card_label_links;
create policy "card_label_links_select_members"
on public.card_label_links
for select
to authenticated
using (public.is_project_member(project_id));

drop policy if exists "card_label_links_write_members" on public.card_label_links;
create policy "card_label_links_write_members"
on public.card_label_links
for all
to authenticated
using (public.has_project_write_access(project_id))
with check (public.has_project_write_access(project_id));

drop policy if exists "checklist_items_select_members" on public.checklist_items;
create policy "checklist_items_select_members"
on public.checklist_items
for select
to authenticated
using (public.is_project_member(project_id));

drop policy if exists "checklist_items_write_members" on public.checklist_items;
create policy "checklist_items_write_members"
on public.checklist_items
for all
to authenticated
using (public.has_project_write_access(project_id))
with check (public.has_project_write_access(project_id));

drop policy if exists "goals_select_members" on public.goals;
create policy "goals_select_members"
on public.goals
for select
to authenticated
using (public.is_project_member(project_id));

drop policy if exists "goals_write_members" on public.goals;
create policy "goals_write_members"
on public.goals
for all
to authenticated
using (public.has_project_write_access(project_id))
with check (public.has_project_write_access(project_id));

do $$
begin
  alter publication supabase_realtime add table public.cards;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.goals;
exception
  when duplicate_object then null;
end $$;

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  color text not null default '#22d3ee',
  owner_id uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default timezone('utc', now()),
  unique (workspace_id, user_id)
);

alter table public.projects add column if not exists workspace_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'projects_workspace_id_fkey'
  ) then
    alter table public.projects
      add constraint projects_workspace_id_fkey
      foreign key (workspace_id) references public.workspaces (id) on delete cascade;
  end if;
end $$;

insert into public.workspaces (name, description, color, owner_id)
select
  concat('Workspace de ', coalesce(nullif(trim(pf.full_name), ''), split_part(pf.email, '@', 1), 'Usuario')),
  'Workspace principal criado automaticamente',
  '#22d3ee',
  pf.id
from public.profiles pf
where exists (
  select 1
  from public.projects p
  where p.owner_id = pf.id
)
and not exists (
  select 1
  from public.workspaces w
  where w.owner_id = pf.id
)
on conflict do nothing;

insert into public.workspace_members (workspace_id, user_id, role)
select w.id, w.owner_id, 'owner'::public.member_role
from public.workspaces w
where not exists (
  select 1
  from public.workspace_members wm
  where wm.workspace_id = w.id
    and wm.user_id = w.owner_id
)
on conflict (workspace_id, user_id) do nothing;

update public.projects p
set workspace_id = (
  select w.id
  from public.workspaces w
  where w.owner_id = p.owner_id
  order by w.created_at asc
  limit 1
)
where p.workspace_id is null;

alter table public.projects alter column workspace_id set not null;

drop trigger if exists set_workspaces_updated_at on public.workspaces;
create trigger set_workspaces_updated_at
before update on public.workspaces
for each row execute function public.set_updated_at();

insert into public.workspace_members (workspace_id, user_id, role)
select distinct p.workspace_id, pm.user_id, pm.role
from public.project_members pm
join public.projects p on p.id = pm.project_id
where not exists (
  select 1
  from public.workspace_members wm
  where wm.workspace_id = p.workspace_id
    and wm.user_id = pm.user_id
)
on conflict (workspace_id, user_id) do nothing;

create or replace function public.is_workspace_member(workspace_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspace_uuid
      and wm.user_id = auth.uid()
  )
  or exists (
    select 1
    from public.workspaces w
    where w.id = workspace_uuid
      and w.owner_id = auth.uid()
  );
$$;

create or replace function public.has_workspace_write_access(workspace_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspace_uuid
      and wm.user_id = auth.uid()
      and wm.role in ('owner', 'admin', 'member')
  )
  or exists (
    select 1
    from public.workspaces w
    where w.id = workspace_uuid
      and w.owner_id = auth.uid()
  );
$$;

create or replace function public.is_workspace_admin(workspace_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspace_uuid
      and wm.user_id = auth.uid()
      and wm.role in ('owner', 'admin')
  )
  or exists (
    select 1
    from public.workspaces w
    where w.id = workspace_uuid
      and w.owner_id = auth.uid()
  );
$$;

create or replace function public.is_project_member(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    join public.projects p on p.id = pm.project_id
    where pm.project_id = project_uuid
      and pm.user_id = auth.uid()
      and public.is_workspace_member(p.workspace_id)
  )
  or exists (
    select 1
    from public.projects p
    where p.id = project_uuid
      and p.owner_id = auth.uid()
      and public.is_workspace_member(p.workspace_id)
  );
$$;

create or replace function public.has_project_write_access(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    join public.projects p on p.id = pm.project_id
    where pm.project_id = project_uuid
      and pm.user_id = auth.uid()
      and pm.role in ('owner', 'admin', 'member')
      and public.is_workspace_member(p.workspace_id)
  )
  or exists (
    select 1
    from public.projects p
    where p.id = project_uuid
      and p.owner_id = auth.uid()
      and public.is_workspace_member(p.workspace_id)
  );
$$;

create or replace function public.is_project_admin(project_uuid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.project_members pm
    join public.projects p on p.id = pm.project_id
    where pm.project_id = project_uuid
      and pm.user_id = auth.uid()
      and pm.role in ('owner', 'admin')
      and public.is_workspace_member(p.workspace_id)
  )
  or exists (
    select 1
    from public.projects p
    where p.id = project_uuid
      and p.owner_id = auth.uid()
      and public.is_workspace_member(p.workspace_id)
  );
$$;

create or replace function public.validate_project_member_workspace()
returns trigger
language plpgsql
as $$
declare
  workspace_ref uuid;
begin
  select workspace_id into workspace_ref
  from public.projects
  where id = new.project_id;

  if workspace_ref is null then
    raise exception 'Projeto % sem workspace associado', new.project_id;
  end if;

  if not exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = workspace_ref
      and wm.user_id = new.user_id
  ) then
    raise exception 'Usuario precisa pertencer ao workspace antes de entrar no projeto';
  end if;

  return new;
end;
$$;

create or replace function public.cleanup_project_access_from_workspace()
returns trigger
language plpgsql
as $$
begin
  delete from public.project_members pm
  using public.projects p
  where pm.project_id = p.id
    and p.workspace_id = old.workspace_id
    and pm.user_id = old.user_id;

  return old;
end;
$$;

drop trigger if exists validate_project_member_workspace_membership on public.project_members;
create trigger validate_project_member_workspace_membership
before insert or update on public.project_members
for each row execute function public.validate_project_member_workspace();

drop trigger if exists cleanup_project_access_from_workspace_members on public.workspace_members;
create trigger cleanup_project_access_from_workspace_members
after delete on public.workspace_members
for each row execute function public.cleanup_project_access_from_workspace();

create index if not exists idx_workspaces_owner on public.workspaces (owner_id);
create index if not exists idx_workspace_members_workspace on public.workspace_members (workspace_id);
create index if not exists idx_workspace_members_user on public.workspace_members (user_id);
create index if not exists idx_projects_workspace on public.projects (workspace_id);

alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;

drop policy if exists "workspaces_select_members" on public.workspaces;
create policy "workspaces_select_members"
on public.workspaces
for select
to authenticated
using (public.is_workspace_member(id));

drop policy if exists "workspaces_insert_owner" on public.workspaces;
create policy "workspaces_insert_owner"
on public.workspaces
for insert
to authenticated
with check (auth.uid() = owner_id);

drop policy if exists "workspaces_update_admins" on public.workspaces;
create policy "workspaces_update_admins"
on public.workspaces
for update
to authenticated
using (public.is_workspace_admin(id))
with check (public.is_workspace_admin(id));

drop policy if exists "workspaces_delete_owner" on public.workspaces;
create policy "workspaces_delete_owner"
on public.workspaces
for delete
to authenticated
using (owner_id = auth.uid());

drop policy if exists "workspace_members_select_members" on public.workspace_members;
create policy "workspace_members_select_members"
on public.workspace_members
for select
to authenticated
using (public.is_workspace_member(workspace_id));

drop policy if exists "workspace_members_insert_admins" on public.workspace_members;
create policy "workspace_members_insert_admins"
on public.workspace_members
for insert
to authenticated
with check (
  public.is_workspace_admin(workspace_id)
  and (
    role in ('admin', 'member', 'viewer')
    or (
      role = 'owner'
      and user_id = auth.uid()
      and exists (
        select 1
        from public.workspaces w
        where w.id = workspace_id
          and w.owner_id = auth.uid()
      )
    )
  )
);

drop policy if exists "workspace_members_update_admins" on public.workspace_members;
create policy "workspace_members_update_admins"
on public.workspace_members
for update
to authenticated
using (public.is_workspace_admin(workspace_id) and role <> 'owner')
with check (
  public.is_workspace_admin(workspace_id)
  and role in ('admin', 'member', 'viewer')
);

drop policy if exists "workspace_members_delete_admins" on public.workspace_members;
create policy "workspace_members_delete_admins"
on public.workspace_members
for delete
to authenticated
using (public.is_workspace_admin(workspace_id) and role <> 'owner');

drop policy if exists "project_members_insert_admins" on public.project_members;
create policy "project_members_insert_admins"
on public.project_members
for insert
to authenticated
with check (
  public.is_project_admin(project_id)
  and (
    role in ('admin', 'member', 'viewer')
    or (
      role = 'owner'
      and user_id = auth.uid()
      and exists (
        select 1
        from public.projects p
        where p.id = project_id
          and p.owner_id = auth.uid()
      )
    )
  )
);

drop policy if exists "project_members_update_admins" on public.project_members;
create policy "project_members_update_admins"
on public.project_members
for update
to authenticated
using (public.is_project_admin(project_id) and role <> 'owner')
with check (
  public.is_project_admin(project_id)
  and role in ('admin', 'member', 'viewer')
);

drop policy if exists "project_members_delete_admins" on public.project_members;
create policy "project_members_delete_admins"
on public.project_members
for delete
to authenticated
using (public.is_project_admin(project_id) and role <> 'owner');

drop policy if exists "projects_select_members" on public.projects;
create policy "projects_select_members"
on public.projects
for select
to authenticated
using (public.is_project_member(id));

drop policy if exists "projects_insert_owner" on public.projects;
create policy "projects_insert_owner"
on public.projects
for insert
to authenticated
with check (
  auth.uid() = owner_id
  and public.has_workspace_write_access(workspace_id)
);

drop policy if exists "projects_update_admins" on public.projects;
create policy "projects_update_admins"
on public.projects
for update
to authenticated
using (public.is_project_admin(id))
with check (public.is_project_admin(id));

drop policy if exists "projects_delete_owner" on public.projects;
create policy "projects_delete_owner"
on public.projects
for delete
to authenticated
using (public.is_project_admin(id));
