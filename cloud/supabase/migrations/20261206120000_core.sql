-- QuotaGuard Cloud — Fase 1: grupos, membros, tokens do coletor, uso e cota.
-- Só números saem da máquina: tokens, modelo, tipo de tarefa, horário e % de cota.
-- Escrita só pela Edge Function `ingest` (service_role). Painel lê com RLS.

create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;

-- ---------------------------------------------------------------- tabelas

create table public.workspaces (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 1 and 80),
  plan        text not null default 'pilot' check (plan in ('pilot', 'solo', 'group', 'company')),
  status      text not null default 'active' check (status in ('active', 'suspended')),
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- user_id fica nulo até o membro entrar no painel web; o coletor usa só o token.
create table public.workspace_members (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  user_id       uuid references auth.users (id) on delete set null,
  display_name  text not null check (char_length(display_name) between 1 and 80),
  role          text not null default 'member' check (role in ('owner', 'admin', 'member')),
  status        text not null default 'active' check (status in ('active', 'removed')),
  created_at    timestamptz not null default now(),
  unique (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members (user_id);

-- Token do coletor: só o hash fica no banco; o texto aparece uma vez ao criar.
create table public.member_tokens (
  id            uuid primary key default gen_random_uuid(),
  member_id     uuid not null references public.workspace_members (id) on delete cascade,
  token_hash    text not null unique,
  token_prefix  text not null,
  label         text check (char_length(label) <= 80),
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  revoked_at    timestamptz
);
create index member_tokens_member_idx on public.member_tokens (member_id);

-- Uso por hora (UTC). O coletor manda o total acumulado da hora; o banco guarda o maior.
create table public.usage_rollups (
  member_id      uuid not null references public.workspace_members (id) on delete cascade,
  workspace_id   uuid not null references public.workspaces (id) on delete cascade,
  machine_id     text not null check (char_length(machine_id) between 1 and 64),
  bucket_start   timestamptz not null,
  model          text not null check (char_length(model) between 1 and 120),
  category       text not null default 'other' check (char_length(category) between 1 and 40),
  input_tokens   bigint not null default 0 check (input_tokens >= 0),
  output_tokens  bigint not null default 0 check (output_tokens >= 0),
  cache_tokens   bigint not null default 0 check (cache_tokens >= 0),
  calls          integer not null default 0 check (calls >= 0),
  updated_at     timestamptz not null default now(),
  primary key (member_id, machine_id, bucket_start, model, category)
);
create index usage_rollups_ws_bucket_idx on public.usage_rollups (workspace_id, bucket_start desc);

create table public.quota_snapshots (
  id             bigint generated always as identity primary key,
  member_id      uuid not null references public.workspace_members (id) on delete cascade,
  workspace_id   uuid not null references public.workspaces (id) on delete cascade,
  machine_id     text not null check (char_length(machine_id) between 1 and 64),
  window_kind    text not null check (window_kind in ('weekly', '5h')),
  remaining_pct  numeric(5, 2) not null check (remaining_pct between 0 and 100),
  resets_at      timestamptz,
  captured_at    timestamptz not null,
  unique (member_id, machine_id, window_kind, captured_at)
);
create index quota_snapshots_ws_time_idx on public.quota_snapshots (workspace_id, captured_at desc);
create index quota_snapshots_member_time_idx on public.quota_snapshots (member_id, captured_at desc);

-- ---------------------------------------------------------------- helpers de RLS

create or replace function private.is_workspace_member(p_workspace_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = p_workspace_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
  );
$$;

create or replace function private.is_workspace_admin(p_workspace_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = p_workspace_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.role in ('owner', 'admin')
  );
$$;

create or replace function private.is_self_member(p_member_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members m
    where m.id = p_member_id and m.user_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------- RLS (só leitura no painel)

alter table public.workspaces        enable row level security;
alter table public.workspace_members enable row level security;
alter table public.member_tokens     enable row level security;
alter table public.usage_rollups     enable row level security;
alter table public.quota_snapshots   enable row level security;

create policy "membros veem o grupo" on public.workspaces
  for select to authenticated using ((select private.is_workspace_member(id)));

create policy "membros veem os colegas" on public.workspace_members
  for select to authenticated using ((select private.is_workspace_member(workspace_id)));

create policy "admin ou dono vê tokens" on public.member_tokens
  for select to authenticated using (
    (select private.is_self_member(member_id))
    or exists (
      select 1 from public.workspace_members m
      where m.id = member_tokens.member_id and (select private.is_workspace_admin(m.workspace_id))
    )
  );

create policy "admin vê tudo, membro vê o seu" on public.usage_rollups
  for select to authenticated using (
    (select private.is_workspace_admin(workspace_id)) or (select private.is_self_member(member_id))
  );

create policy "admin vê tudo, membro vê o seu" on public.quota_snapshots
  for select to authenticated using (
    (select private.is_workspace_admin(workspace_id)) or (select private.is_self_member(member_id))
  );

-- ---------------------------------------------------------------- ingestão (chamada pela Edge Function)

create or replace function public.qg_ingest(p_token_hash text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_member_id    uuid;
  v_workspace_id uuid;
  v_machine      text;
  v_rollups      integer := 0;
  v_quota        integer := 0;
begin
  select m.id, m.workspace_id into v_member_id, v_workspace_id
  from public.member_tokens t
  join public.workspace_members m on m.id = t.member_id
  join public.workspaces w on w.id = m.workspace_id
  where t.token_hash = p_token_hash
    and t.revoked_at is null
    and m.status = 'active'
    and w.status = 'active';

  if v_member_id is null then
    return jsonb_build_object('ok', false, 'error', 'invalid_token');
  end if;

  v_machine := left(coalesce(nullif(btrim(p_payload ->> 'machine_id'), ''), 'default'), 64);

  with src as (
    select
      date_trunc('hour', (r ->> 'bucket_start')::timestamptz) as bucket_start,
      left(btrim(r ->> 'model'), 120) as model,
      left(coalesce(nullif(btrim(r ->> 'category'), ''), 'other'), 40) as category,
      greatest(coalesce((r ->> 'input_tokens')::bigint, 0), 0) as input_tokens,
      greatest(coalesce((r ->> 'output_tokens')::bigint, 0), 0) as output_tokens,
      greatest(coalesce((r ->> 'cache_tokens')::bigint, 0), 0) as cache_tokens,
      greatest(coalesce((r ->> 'calls')::integer, 0), 0) as calls
    from jsonb_array_elements(coalesce(p_payload -> 'rollups', '[]'::jsonb)) r
    where nullif(btrim(r ->> 'model'), '') is not null
      and r ->> 'bucket_start' is not null
  ), agg as (
    select bucket_start, model, category,
           sum(input_tokens) as input_tokens, sum(output_tokens) as output_tokens,
           sum(cache_tokens) as cache_tokens, sum(calls)::integer as calls
    from src
    where bucket_start between now() - interval '35 days' and now() + interval '1 hour'
    group by 1, 2, 3
  ), ins as (
    insert into public.usage_rollups as u
      (member_id, workspace_id, machine_id, bucket_start, model, category,
       input_tokens, output_tokens, cache_tokens, calls)
    select v_member_id, v_workspace_id, v_machine, bucket_start, model, category,
           input_tokens, output_tokens, cache_tokens, calls
    from agg
    on conflict (member_id, machine_id, bucket_start, model, category) do update set
      input_tokens  = greatest(u.input_tokens,  excluded.input_tokens),
      output_tokens = greatest(u.output_tokens, excluded.output_tokens),
      cache_tokens  = greatest(u.cache_tokens,  excluded.cache_tokens),
      calls         = greatest(u.calls,         excluded.calls),
      updated_at    = now()
    returning 1
  )
  select count(*) into v_rollups from ins;

  with ins as (
    insert into public.quota_snapshots
      (member_id, workspace_id, machine_id, window_kind, remaining_pct, resets_at, captured_at)
    select v_member_id, v_workspace_id, v_machine,
           q ->> 'window_kind',
           least(greatest((q ->> 'remaining_pct')::numeric, 0), 100),
           (q ->> 'resets_at')::timestamptz,
           (q ->> 'captured_at')::timestamptz
    from jsonb_array_elements(coalesce(p_payload -> 'quota', '[]'::jsonb)) q
    where q ->> 'window_kind' in ('weekly', '5h')
      and q ->> 'remaining_pct' is not null
      and q ->> 'captured_at' is not null
      and (q ->> 'captured_at')::timestamptz between now() - interval '35 days' and now() + interval '1 hour'
    on conflict (member_id, machine_id, window_kind, captured_at) do nothing
    returning 1
  )
  select count(*) into v_quota from ins;

  update public.member_tokens set last_used_at = now() where token_hash = p_token_hash;

  return jsonb_build_object('ok', true, 'rollups', v_rollups, 'quota', v_quota);
end;
$$;

-- ---------------------------------------------------------------- tokens (piloto: rodar no SQL Editor)

-- Devolve o token em texto UMA vez. Só postgres/service_role executam.
create or replace function private.create_member_token(p_member_id uuid, p_label text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text := 'qg_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  insert into public.member_tokens (member_id, token_hash, token_prefix, label)
  values (p_member_id, encode(extensions.digest(v_token, 'sha256'), 'hex'), left(v_token, 10), p_label);
  return v_token;
end;
$$;

-- ---------------------------------------------------------------- permissões

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant select on public.workspaces, public.workspace_members,
                public.usage_rollups, public.quota_snapshots to authenticated;
grant select (id, member_id, token_prefix, label, created_at, last_used_at, revoked_at)
  on public.member_tokens to authenticated;

grant usage on schema private to authenticated;
grant execute on function private.is_workspace_member(uuid),
                          private.is_workspace_admin(uuid),
                          private.is_self_member(uuid) to authenticated;

grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.qg_ingest(text, jsonb) to service_role;
grant usage on schema private to service_role;
grant execute on function private.create_member_token(uuid, text) to service_role;
