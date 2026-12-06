-- QuotaVisor — Fase 2: login, convites, área de membros e super admin.
-- Regra de segurança: tabelas só têm SELECT com RLS; toda escrita do painel passa
-- por RPC `qv_*` (security definer) que confere quem chama. Nada executa como anon.

-- ---------------------------------------------------------------- padrão: função nova não nasce executável

alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema private revoke execute on functions from public, anon;

-- ---------------------------------------------------------------- tabelas

create table public.platform_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now()
);

alter table public.workspaces
  add column max_members integer not null default 6 check (max_members between 1 and 500);

create table public.workspace_invites (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  email         text not null check (
                  email = lower(email)
                  and char_length(email) <= 254
                  and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  role          text not null default 'member' check (role in ('admin', 'member')),
  invited_by    uuid references auth.users (id) on delete set null,
  created_at    timestamptz not null default now(),
  accepted_at   timestamptz,
  revoked_at    timestamptz
);
create unique index workspace_invites_pending_uq
  on public.workspace_invites (workspace_id, email)
  where accepted_at is null and revoked_at is null;
create index workspace_invites_email_idx on public.workspace_invites (email)
  where accepted_at is null and revoked_at is null;

-- Toda ação do super admin fica registrada.
create table public.admin_audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references auth.users (id) on delete set null,
  action      text not null,
  target_id   uuid,
  before      jsonb,
  after       jsonb,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- helpers

create or replace function private.is_platform_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins a where a.user_id = (select auth.uid()));
$$;

-- E-mail confirmado de quem chama (nulo se não confirmou).
create or replace function private.my_email()
returns text language sql stable security definer set search_path = '' as $$
  select lower(u.email) from auth.users u
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null;
$$;

create or replace function private.require_uid()
returns uuid language plpgsql stable set search_path = '' as $$
declare v uuid := auth.uid();
begin
  if v is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  return v;
end;
$$;

create or replace function private.my_role(p_workspace_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select m.role from public.workspace_members m
  where m.workspace_id = p_workspace_id and m.user_id = (select auth.uid()) and m.status = 'active';
$$;

-- ---------------------------------------------------------------- RLS novas

alter table public.platform_admins   enable row level security;
alter table public.workspace_invites enable row level security;
alter table public.admin_audit_log   enable row level security;

create policy "vê o próprio registro" on public.platform_admins
  for select to authenticated using (user_id = (select auth.uid()));

create policy "admin do grupo ou convidado" on public.workspace_invites
  for select to authenticated using (
    (select private.is_workspace_admin(workspace_id)) or email = (select private.my_email())
  );

create policy "super admin" on public.admin_audit_log
  for select to authenticated using ((select private.is_platform_admin()));

-- ---------------------------------------------------------------- RPCs do membro

create or replace function public.qv_create_workspace(p_name text, p_display_name text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_uid();
  v_email text := private.my_email();
  v_ws    uuid;
begin
  if v_email is null then raise exception 'email_not_confirmed' using errcode = '42501'; end if;
  if nullif(btrim(p_name), '') is null then raise exception 'name_required' using errcode = '22023'; end if;
  if (select count(*) from public.workspace_members
      where user_id = v_uid and role = 'owner' and status = 'active') >= 3 then
    raise exception 'workspace_limit' using errcode = 'P0001';
  end if;

  insert into public.workspaces (name, created_by) values (left(btrim(p_name), 80), v_uid)
  returning id into v_ws;
  insert into public.workspace_members (workspace_id, user_id, display_name, role)
  values (v_ws, v_uid, left(coalesce(nullif(btrim(p_display_name), ''), split_part(v_email, '@', 1)), 80), 'owner');
  return v_ws;
end;
$$;

create or replace function public.qv_invite_member(p_workspace_id uuid, p_email text, p_role text default 'member')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_uid();
  v_role  text := private.my_role(p_workspace_id);
  v_email text := lower(btrim(p_email));
  v_max   integer;
  v_used  integer;
  v_id    uuid;
begin
  if v_role is null or v_role not in ('owner', 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'member') then raise exception 'invalid_role' using errcode = '22023'; end if;
  if p_role = 'admin' and v_role <> 'owner' then raise exception 'forbidden' using errcode = '42501'; end if;

  if exists (
    select 1 from public.workspace_members m join auth.users u on u.id = m.user_id
    where m.workspace_id = p_workspace_id and m.status = 'active' and lower(u.email) = v_email
  ) then
    raise exception 'already_member' using errcode = 'P0001';
  end if;

  select w.max_members into v_max from public.workspaces w where w.id = p_workspace_id for update;
  select (select count(*) from public.workspace_members where workspace_id = p_workspace_id and status = 'active')
       + (select count(*) from public.workspace_invites
          where workspace_id = p_workspace_id and accepted_at is null and revoked_at is null and email <> v_email)
    into v_used;
  if v_used >= v_max then raise exception 'seat_limit' using errcode = 'P0001'; end if;

  insert into public.workspace_invites (workspace_id, email, role, invited_by)
  values (p_workspace_id, v_email, p_role, v_uid)
  on conflict (workspace_id, email) where accepted_at is null and revoked_at is null
  do update set role = excluded.role
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.qv_revoke_invite(p_invite_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ws uuid;
begin
  perform private.require_uid();
  select workspace_id into v_ws from public.workspace_invites where id = p_invite_id;
  if v_ws is null or not private.is_workspace_admin(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.workspace_invites set revoked_at = now()
  where id = p_invite_id and accepted_at is null and revoked_at is null;
end;
$$;

-- Chamado no login: entra nos grupos que convidaram o e-mail confirmado.
create or replace function public.qv_accept_invites()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_uid();
  v_email text := private.my_email();
  v_inv   record;
  v_n     integer := 0;
begin
  if v_email is null then return 0; end if;
  for v_inv in
    select i.id, i.workspace_id, i.role from public.workspace_invites i
    join public.workspaces w on w.id = i.workspace_id
    where i.email = v_email and i.accepted_at is null and i.revoked_at is null and w.status = 'active'
    for update of i
  loop
    insert into public.workspace_members as wm (workspace_id, user_id, display_name, role)
    values (v_inv.workspace_id, v_uid, left(split_part(v_email, '@', 1), 80), v_inv.role)
    on conflict (workspace_id, user_id) do update
      set status = 'active',
          role = case when wm.role = 'owner' then 'owner' else excluded.role end;
    update public.workspace_invites set accepted_at = now() where id = v_inv.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

create or replace function public.qv_remove_member(p_member_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid    uuid := private.require_uid();
  v_target record;
  v_role   text;
begin
  select m.workspace_id, m.user_id, m.role into v_target
  from public.workspace_members m where m.id = p_member_id and m.status = 'active';
  if v_target is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if v_target.role = 'owner' then raise exception 'cannot_remove_owner' using errcode = 'P0001'; end if;

  v_role := private.my_role(v_target.workspace_id);
  if not (
    v_target.user_id = v_uid                                   -- sair do grupo
    or v_role = 'owner'
    or (v_role = 'admin' and v_target.role = 'member')
  ) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.workspace_members set status = 'removed' where id = p_member_id;
  update public.member_tokens set revoked_at = now() where member_id = p_member_id and revoked_at is null;
end;
$$;

create or replace function public.qv_set_member_role(p_member_id uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_ws uuid; v_cur text;
begin
  perform private.require_uid();
  if p_role not in ('admin', 'member') then raise exception 'invalid_role' using errcode = '22023'; end if;
  select workspace_id, role into v_ws, v_cur from public.workspace_members
  where id = p_member_id and status = 'active';
  if v_ws is null or private.my_role(v_ws) is distinct from 'owner' or v_cur = 'owner' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.workspace_members set role = p_role where id = p_member_id;
end;
$$;

create or replace function public.qv_rename_member(p_member_id uuid, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_uid(); v_ws uuid; v_user uuid;
begin
  if nullif(btrim(p_name), '') is null then raise exception 'name_required' using errcode = '22023'; end if;
  select workspace_id, user_id into v_ws, v_user from public.workspace_members
  where id = p_member_id and status = 'active';
  if v_ws is null or not (v_user = v_uid or private.is_workspace_admin(v_ws)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.workspace_members set display_name = left(btrim(p_name), 80) where id = p_member_id;
end;
$$;

create or replace function public.qv_rename_workspace(p_workspace_id uuid, p_name text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_uid();
  if nullif(btrim(p_name), '') is null then raise exception 'name_required' using errcode = '22023'; end if;
  if not private.is_workspace_admin(p_workspace_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.workspaces set name = left(btrim(p_name), 80) where id = p_workspace_id;
end;
$$;

-- Token do coletor do próprio membro. O texto volta UMA vez.
create or replace function public.qv_create_token(p_workspace_id uuid, p_label text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_uid(); v_member uuid;
begin
  select m.id into v_member from public.workspace_members m
  join public.workspaces w on w.id = m.workspace_id
  where m.workspace_id = p_workspace_id and m.user_id = v_uid and m.status = 'active' and w.status = 'active';
  if v_member is null then raise exception 'forbidden' using errcode = '42501'; end if;
  if (select count(*) from public.member_tokens where member_id = v_member and revoked_at is null) >= 5 then
    raise exception 'token_limit' using errcode = 'P0001';
  end if;
  return private.create_member_token(v_member, left(nullif(btrim(p_label), ''), 80));
end;
$$;

create or replace function public.qv_revoke_token(p_token_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_uid(); v_ws uuid; v_user uuid;
begin
  select m.workspace_id, m.user_id into v_ws, v_user
  from public.member_tokens t join public.workspace_members m on m.id = t.member_id
  where t.id = p_token_id;
  if v_ws is null or not (v_user = v_uid or private.is_workspace_admin(v_ws)) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.member_tokens set revoked_at = now() where id = p_token_id and revoked_at is null;
end;
$$;

-- ---------------------------------------------------------------- leituras do painel (RLS se aplica: invoker)

create or replace function public.qv_usage_daily(p_workspace_id uuid, p_days integer default 30, p_tz text default 'UTC')
returns table (day date, member_id uuid, model text, category text,
               input_tokens bigint, output_tokens bigint, cache_tokens bigint, calls bigint)
language sql stable security invoker set search_path = '' as $$
  select (u.bucket_start at time zone p_tz)::date, u.member_id, u.model, u.category,
         sum(u.input_tokens)::bigint, sum(u.output_tokens)::bigint, sum(u.cache_tokens)::bigint, sum(u.calls)::bigint
  from public.usage_rollups u
  where u.workspace_id = p_workspace_id
    and u.bucket_start >= now() - make_interval(days => least(greatest(p_days, 1), 90))
  group by 1, 2, 3, 4;
$$;

create or replace function public.qv_quota_latest(p_workspace_id uuid)
returns table (member_id uuid, machine_id text, window_kind text, remaining_pct numeric,
               resets_at timestamptz, captured_at timestamptz)
language sql stable security invoker set search_path = '' as $$
  select distinct on (q.member_id, q.window_kind)
         q.member_id, q.machine_id, q.window_kind, q.remaining_pct, q.resets_at, q.captured_at
  from public.quota_snapshots q
  where q.workspace_id = p_workspace_id and q.captured_at >= now() - interval '8 days'
  order by q.member_id, q.window_kind, q.captured_at desc;
$$;

-- ---------------------------------------------------------------- super admin

create or replace function private.require_platform_admin()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare v uuid := private.require_uid();
begin
  if not private.is_platform_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return v;
end;
$$;

create or replace function public.qv_admin_stats()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return jsonb_build_object(
    'users',             (select count(*) from auth.users),
    'users_7d',          (select count(*) from auth.users where created_at >= now() - interval '7 days'),
    'workspaces',        (select count(*) from public.workspaces),
    'workspaces_active', (select count(*) from public.workspaces where status = 'active'),
    'members',           (select count(*) from public.workspace_members where status = 'active'),
    'collectors_24h',    (select count(distinct member_id) from public.usage_rollups
                          where updated_at >= now() - interval '24 hours'),
    'tokens_7d',         (select coalesce(sum(input_tokens + output_tokens + cache_tokens), 0) from public.usage_rollups
                          where bucket_start >= now() - interval '7 days')
  );
end;
$$;

create or replace function public.qv_admin_workspaces()
returns table (id uuid, name text, plan text, status text, max_members integer, created_at timestamptz,
               owner_email text, members bigint, pending_invites bigint, active_tokens bigint,
               tokens_7d bigint, last_seen timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
  select w.id, w.name, w.plan, w.status, w.max_members, w.created_at,
         (select u.email::text from public.workspace_members m join auth.users u on u.id = m.user_id
          where m.workspace_id = w.id and m.role = 'owner' limit 1),
         (select count(*) from public.workspace_members m where m.workspace_id = w.id and m.status = 'active'),
         (select count(*) from public.workspace_invites i
          where i.workspace_id = w.id and i.accepted_at is null and i.revoked_at is null),
         (select count(*) from public.member_tokens t join public.workspace_members m on m.id = t.member_id
          where m.workspace_id = w.id and t.revoked_at is null),
         (select coalesce(sum(r.input_tokens + r.output_tokens + r.cache_tokens), 0)::bigint
          from public.usage_rollups r where r.workspace_id = w.id and r.bucket_start >= now() - interval '7 days'),
         (select max(r.updated_at) from public.usage_rollups r where r.workspace_id = w.id)
  from public.workspaces w
  order by w.created_at desc;
end;
$$;

create or replace function public.qv_admin_update_workspace(
  p_workspace_id uuid, p_plan text default null, p_status text default null, p_max_members integer default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := private.require_platform_admin(); v_before jsonb; v_after jsonb;
begin
  select to_jsonb(w) - 'created_by' into v_before from public.workspaces w where w.id = p_workspace_id;
  if v_before is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  update public.workspaces set
    plan        = coalesce(p_plan, plan),
    status      = coalesce(p_status, status),
    max_members = coalesce(p_max_members, max_members)
  where id = p_workspace_id
  returning to_jsonb(workspaces) - 'created_by' into v_after;
  insert into public.admin_audit_log (actor_id, action, target_id, before, after)
  values (v_uid, 'workspace.update', p_workspace_id, v_before, v_after);
end;
$$;

-- ---------------------------------------------------------------- permissões

revoke all on public.platform_admins, public.workspace_invites, public.admin_audit_log from anon, authenticated;
grant select on public.platform_admins, public.workspace_invites, public.admin_audit_log to authenticated;
grant all on public.platform_admins, public.workspace_invites, public.admin_audit_log to service_role;
grant usage, select on all sequences in schema public to service_role;

revoke execute on all functions in schema public  from public, anon;
revoke execute on all functions in schema private from public, anon;

grant execute on function private.is_platform_admin(), private.my_email() to authenticated;

grant execute on function
  public.qv_create_workspace(text, text),
  public.qv_invite_member(uuid, text, text),
  public.qv_revoke_invite(uuid),
  public.qv_accept_invites(),
  public.qv_remove_member(uuid),
  public.qv_set_member_role(uuid, text),
  public.qv_rename_member(uuid, text),
  public.qv_rename_workspace(uuid, text),
  public.qv_create_token(uuid, text),
  public.qv_revoke_token(uuid),
  public.qv_usage_daily(uuid, integer, text),
  public.qv_quota_latest(uuid),
  public.qv_admin_stats(),
  public.qv_admin_workspaces(),
  public.qv_admin_update_workspace(uuid, text, text, integer)
to authenticated;

-- qg_ingest continua só para a Edge Function.
revoke execute on function public.qg_ingest(text, jsonb) from authenticated;
grant execute on function public.qg_ingest(text, jsonb) to service_role;
