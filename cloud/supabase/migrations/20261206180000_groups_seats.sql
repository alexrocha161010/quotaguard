-- QuotaVisor — Fase 3: grupos estilo "vagas compartilhadas".
-- Assinatura do grupo (nome, valor mensal → valor por vaga), cor, link de convite
-- (#/join/<código>) e resumo dos grupos para a tela "Meus Grupos".
-- Mesma regra da fase 2: tabelas só SELECT com RLS; escrita só por RPC qv_*.

-- ---------------------------------------------------------------- código de convite

create or replace function private.new_invite_code()
returns text language sql volatile set search_path = '' as $$
  -- 12 caracteres sem ambiguidade (sem 0/O/1/l/I).
  select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + (get_byte(b, i) % 31), 1), '' order by i)
  from (select extensions.gen_random_bytes(12) as b) r, generate_series(0, 11) i;
$$;

alter table public.workspaces
  add column subscription_name text check (char_length(subscription_name) <= 60),
  add column monthly_price     numeric(10, 2) check (monthly_price is null or monthly_price between 0 and 1000000),
  add column currency          text not null default 'BRL' check (currency in ('BRL', 'USD', 'EUR')),
  add column color             text not null default 'teal'
                               check (color in ('teal', 'indigo', 'violet', 'rose', 'amber', 'emerald', 'sky', 'slate')),
  add column invite_code       text unique;

update public.workspaces set invite_code = private.new_invite_code() where invite_code is null;
alter table public.workspaces alter column invite_code set default private.new_invite_code();
alter table public.workspaces alter column invite_code set not null;

-- O código só sai por RPC para dono/admin: membro comum não lê a coluna.
revoke select on public.workspaces from authenticated;
grant select (id, name, plan, status, created_by, created_at, max_members,
              subscription_name, monthly_price, currency, color)
  on public.workspaces to authenticated;

-- ---------------------------------------------------------------- criar grupo (com assinatura)

drop function public.qv_create_workspace(text, text);

create function public.qv_create_workspace(
  p_name text, p_display_name text default null, p_subscription_name text default null,
  p_monthly_price numeric default null, p_currency text default 'BRL', p_color text default 'teal')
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

  insert into public.workspaces (name, created_by, subscription_name, monthly_price, currency, color)
  values (left(btrim(p_name), 80), v_uid, left(nullif(btrim(p_subscription_name), ''), 60),
          p_monthly_price, coalesce(p_currency, 'BRL'), coalesce(p_color, 'teal'))
  returning id into v_ws;
  insert into public.workspace_members (workspace_id, user_id, display_name, role)
  values (v_ws, v_uid, left(coalesce(nullif(btrim(p_display_name), ''), split_part(v_email, '@', 1)), 80), 'owner');
  return v_ws;
end;
$$;

-- ---------------------------------------------------------------- configurações do grupo

create or replace function public.qv_update_workspace(
  p_workspace_id uuid, p_name text, p_subscription_name text, p_monthly_price numeric,
  p_currency text, p_color text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_uid();
  if not private.is_workspace_admin(p_workspace_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if nullif(btrim(p_name), '') is null then raise exception 'name_required' using errcode = '22023'; end if;
  update public.workspaces set
    name              = left(btrim(p_name), 80),
    subscription_name = left(nullif(btrim(p_subscription_name), ''), 60),
    monthly_price     = p_monthly_price,
    currency          = coalesce(p_currency, currency),
    color             = coalesce(p_color, color)
  where id = p_workspace_id;
end;
$$;

-- ---------------------------------------------------------------- link de convite

create or replace function public.qv_get_invite_code(p_workspace_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_uid();
  if not private.is_workspace_admin(p_workspace_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select invite_code from public.workspaces where id = p_workspace_id);
end;
$$;

-- Gera código novo: o link antigo para de funcionar.
create or replace function public.qv_reset_invite_code(p_workspace_id uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  perform private.require_uid();
  if not private.is_workspace_admin(p_workspace_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.workspaces set invite_code = private.new_invite_code() where id = p_workspace_id
  returning invite_code into v;
  return v;
end;
$$;

create or replace function private.seats_used(p_workspace_id uuid, p_except_email text default null)
returns integer language sql stable security definer set search_path = '' as $$
  select ((select count(*) from public.workspace_members
           where workspace_id = p_workspace_id and status = 'active')
        + (select count(*) from public.workspace_invites
           where workspace_id = p_workspace_id and accepted_at is null and revoked_at is null
             and email is distinct from p_except_email))::integer;
$$;

-- Prévia do convite (quem abre o link já logado vê o grupo antes de entrar).
create or replace function public.qv_join_preview(p_code text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_uid(); w record;
begin
  select * into w from public.workspaces
  where invite_code = lower(btrim(p_code)) and status = 'active';
  if w.id is null then return null; end if;
  return jsonb_build_object(
    'id', w.id, 'name', w.name, 'subscription_name', w.subscription_name, 'color', w.color,
    'monthly_price', w.monthly_price, 'currency', w.currency, 'max_members', w.max_members,
    'members', (select count(*) from public.workspace_members where workspace_id = w.id and status = 'active'),
    'seats_used', private.seats_used(w.id, private.my_email()),
    'already_member', exists (select 1 from public.workspace_members
                              where workspace_id = w.id and user_id = v_uid and status = 'active'));
end;
$$;

create or replace function public.qv_join_by_code(p_code text, p_display_name text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_uid();
  v_email text := private.my_email();
  v_ws    record;
begin
  if v_email is null then raise exception 'email_not_confirmed' using errcode = '42501'; end if;
  select id, max_members into v_ws from public.workspaces
  where invite_code = lower(btrim(p_code)) and status = 'active' for update;
  if v_ws.id is null then raise exception 'invalid_code' using errcode = 'P0002'; end if;

  if exists (select 1 from public.workspace_members
             where workspace_id = v_ws.id and user_id = v_uid and status = 'active') then
    return v_ws.id;
  end if;
  if private.seats_used(v_ws.id, v_email) >= v_ws.max_members then
    raise exception 'seat_limit' using errcode = 'P0001';
  end if;

  insert into public.workspace_members as wm (workspace_id, user_id, display_name, role)
  values (v_ws.id, v_uid, left(coalesce(nullif(btrim(p_display_name), ''), split_part(v_email, '@', 1)), 80), 'member')
  on conflict (workspace_id, user_id) do update
    set status = 'active',
        display_name = coalesce(nullif(btrim(p_display_name), ''), wm.display_name),
        role = case when wm.role = 'owner' then 'owner' else 'member' end;
  update public.workspace_invites set accepted_at = now()
  where workspace_id = v_ws.id and email = v_email and accepted_at is null and revoked_at is null;
  return v_ws.id;
end;
$$;

-- ---------------------------------------------------------------- resumo "Meus Grupos"
-- Mesmo escopo da RLS: dono/admin veem o grupo todo; membro vê o próprio uso e cota.

create or replace function public.qv_my_workspaces()
returns table (
  id uuid, name text, plan text, status text, max_members integer,
  subscription_name text, monthly_price numeric, currency text, color text,
  my_role text, my_member_id uuid, scope text, members jsonb, members_count integer, pending_invites integer,
  tokens_7d bigint, machines_7d integer, weekly_pct numeric, five_pct numeric, last_seen timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_uid();
begin
  return query
  with mine as (
    select m.workspace_id, m.role, m.id as member_id from public.workspace_members m
    where m.user_id = v_uid and m.status = 'active'
  ), scoped as (   -- membros cujo uso quem chama pode ver
    select mi.workspace_id, x.id as member_id
    from mine mi join public.workspace_members x on x.workspace_id = mi.workspace_id
    where mi.role in ('owner', 'admin') or x.id = mi.member_id
  ), use7 as (
    select s.workspace_id,
           sum(u.input_tokens + u.output_tokens + u.cache_tokens)::bigint as tokens,
           count(distinct (u.member_id, u.machine_id))::integer as machines,
           max(u.updated_at) as last_seen
    from scoped s join public.usage_rollups u on u.member_id = s.member_id
    where u.bucket_start >= now() - interval '7 days'
    group by s.workspace_id
  ), q as (
    select distinct on (s.member_id, qs.window_kind) s.workspace_id, qs.window_kind, qs.remaining_pct
    from scoped s join public.quota_snapshots qs on qs.member_id = s.member_id
    where qs.captured_at >= now() - case when qs.window_kind = '5h' then interval '6 hours' else interval '8 days' end
    order by s.member_id, qs.window_kind, qs.captured_at desc
  ), qmin as (
    select q.workspace_id,
           min(q.remaining_pct) filter (where q.window_kind = 'weekly') as weekly,
           min(q.remaining_pct) filter (where q.window_kind = '5h') as five
    from q group by q.workspace_id
  )
  select w.id, w.name, w.plan, w.status, w.max_members,
         w.subscription_name, w.monthly_price, w.currency, w.color,
         mi.role, mi.member_id,
         case when mi.role in ('owner', 'admin') then 'team' else 'self' end,
         coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.display_name, 'role', x.role)
                                    order by (x.role = 'owner') desc, x.created_at)
                   from public.workspace_members x where x.workspace_id = w.id and x.status = 'active'), '[]'::jsonb),
         (select count(*)::integer from public.workspace_members x where x.workspace_id = w.id and x.status = 'active'),
         (select count(*)::integer from public.workspace_invites i
          where i.workspace_id = w.id and i.accepted_at is null and i.revoked_at is null),
         coalesce(u.tokens, 0), coalesce(u.machines, 0), qm.weekly, qm.five, u.last_seen
  from mine mi
  join public.workspaces w on w.id = mi.workspace_id
  left join use7 u on u.workspace_id = w.id
  left join qmin qm on qm.workspace_id = w.id
  order by w.name;
end;
$$;

-- ---------------------------------------------------------------- permissões

revoke execute on all functions in schema public  from public, anon;
revoke execute on all functions in schema private from public, anon;

grant execute on function
  public.qv_create_workspace(text, text, text, numeric, text, text),
  public.qv_update_workspace(uuid, text, text, numeric, text, text),
  public.qv_get_invite_code(uuid),
  public.qv_reset_invite_code(uuid),
  public.qv_join_preview(text),
  public.qv_join_by_code(text, text),
  public.qv_my_workspaces()
to authenticated;
