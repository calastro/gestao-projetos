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
