-- QuotaVisor — Fase 5: flag `owner_pays` para permitir rateio sem incluir o organizador (admin).
-- O dono continua ocupando 1 vaga em `max_members`, mas quando `owner_pays = false`
-- o cálculo por vaga divide `monthly_price` apenas pelas vagas adicionais (`max_members - 1`).

alter table public.workspaces
  add column owner_pays boolean not null default true;

grant select (owner_pays) on public.workspaces to authenticated;

-- ---------------------------------------------------------------- criar / editar grupo

drop function public.qv_create_workspace(text, text, text, numeric, text, text, text, boolean, text, integer);

create function public.qv_create_workspace(
  p_name text, p_display_name text default null, p_subscription_name text default null,
  p_monthly_price numeric default null, p_currency text default 'BRL', p_color text default 'teal',
  p_category text default null, p_is_listed boolean default false, p_description text default null,
  p_max_members integer default null, p_owner_pays boolean default true)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_uid();
  v_email text := private.my_email();
  v_ws    uuid;
begin
  if v_email is null then raise exception 'email_not_confirmed' using errcode = '42501'; end if;
  if nullif(btrim(p_name), '') is null then raise exception 'name_required' using errcode = '22023'; end if;
  if p_max_members is not null and p_max_members not between 2 and 20 then
    raise exception 'seats_range' using errcode = '22023';
  end if;
  if (select count(*) from public.workspace_members
      where user_id = v_uid and role = 'owner' and status = 'active') >= 3 then
    raise exception 'workspace_limit' using errcode = 'P0001';
  end if;

  insert into public.workspaces (name, created_by, subscription_name, monthly_price, currency, color,
                                 category, is_listed, description, listed_at, max_members, owner_pays)
  values (left(btrim(p_name), 80), v_uid, left(nullif(btrim(p_subscription_name), ''), 60),
          p_monthly_price, coalesce(p_currency, 'BRL'), coalesce(p_color, 'teal'),
          coalesce(p_category, 'assistants'), coalesce(p_is_listed, false),
          left(nullif(btrim(p_description), ''), 400),
          case when p_is_listed then now() end, coalesce(p_max_members, 6), coalesce(p_owner_pays, true))
  returning id into v_ws;
  insert into public.workspace_members (workspace_id, user_id, display_name, role)
  values (v_ws, v_uid, left(coalesce(nullif(btrim(p_display_name), ''), split_part(v_email, '@', 1)), 80), 'owner');
  return v_ws;
end;
$$;

drop function public.qv_update_workspace(uuid, text, text, numeric, text, text, text, boolean, text, integer);

create function public.qv_update_workspace(
  p_workspace_id uuid, p_name text, p_subscription_name text, p_monthly_price numeric,
  p_currency text, p_color text,
  p_category text default null, p_is_listed boolean default null, p_description text default null,
  p_max_members integer default null, p_owner_pays boolean default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_uid();
  if not private.is_workspace_admin(p_workspace_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if nullif(btrim(p_name), '') is null then raise exception 'name_required' using errcode = '22023'; end if;
  if p_max_members is not null then
    if p_max_members not between 2 and 20 then raise exception 'seats_range' using errcode = '22023'; end if;
    if p_max_members < private.seats_used(p_workspace_id) then raise exception 'seats_below_used' using errcode = 'P0001'; end if;
  end if;
  update public.workspaces set
    name              = left(btrim(p_name), 80),
    subscription_name = left(nullif(btrim(p_subscription_name), ''), 60),
    monthly_price     = p_monthly_price,
    currency          = coalesce(p_currency, currency),
    color             = coalesce(p_color, color),
    category          = coalesce(p_category, category),
    description       = case when p_description is null then description else left(nullif(btrim(p_description), ''), 400) end,
    listed_at         = case when p_is_listed and not is_listed then now() else listed_at end,
    is_listed         = coalesce(p_is_listed, is_listed),
    max_members       = coalesce(p_max_members, max_members),
    owner_pays        = coalesce(p_owner_pays, owner_pays)
  where id = p_workspace_id;
end;
$$;

-- ---------------------------------------------------------------- prévia do convite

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
    'owner_pays', w.owner_pays,
    'members', (select count(*) from public.workspace_members where workspace_id = w.id and status = 'active'),
    'seats_used', private.seats_used(w.id, private.my_email()),
    'already_member', exists (select 1 from public.workspace_members
                              where workspace_id = w.id and user_id = v_uid and status = 'active'));
end;
$$;

-- ---------------------------------------------------------------- vitrine

drop function public.qv_market_list(text, text);

create function public.qv_market_list(p_category text default null, p_query text default null)
returns table (
  id uuid, name text, subscription_name text, category text, description text, color text,
  monthly_price numeric, currency text, max_members integer, owner_pays boolean, seats_used integer,
  owner_name text, listed_at timestamptz, my_status text)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := private.require_uid();
  v_q   text := nullif(lower(btrim(p_query)), '');
begin
  return query
  select w.id, w.name, w.subscription_name, w.category, w.description, w.color,
         w.monthly_price, w.currency, w.max_members, w.owner_pays, private.seats_used(w.id),
         (select x.display_name from public.workspace_members x
          where x.workspace_id = w.id and x.role = 'owner' and x.status = 'active' limit 1),
         w.listed_at,
         case
           when exists (select 1 from public.workspace_members x
                        where x.workspace_id = w.id and x.user_id = v_uid and x.status = 'active') then 'member'
           when exists (select 1 from public.join_requests r
                        where r.workspace_id = w.id and r.user_id = v_uid and r.status = 'pending') then 'pending'
         end
  from public.workspaces w
  where w.is_listed and w.status = 'active'
    and (p_category is null or w.category = p_category)
    and (v_q is null or lower(w.name || ' ' || coalesce(w.subscription_name, '') || ' ' || coalesce(w.description, '')) like '%' || v_q || '%')
  order by (private.seats_used(w.id) < w.max_members) desc, w.listed_at desc nulls last
  limit 200;
end;
$$;

create or replace function public.qv_market_group(p_workspace_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_uid uuid := private.require_uid(); w record;
begin
  select * into w from public.workspaces where id = p_workspace_id and status = 'active';
  if w.id is null then return null; end if;
  if not w.is_listed and not exists (select 1 from public.workspace_members
                                     where workspace_id = w.id and user_id = v_uid and status = 'active') then
    return null;
  end if;
  return jsonb_build_object(
    'id', w.id, 'name', w.name, 'subscription_name', w.subscription_name, 'category', w.category,
    'description', w.description, 'color', w.color, 'monthly_price', w.monthly_price, 'currency', w.currency,
    'max_members', w.max_members, 'owner_pays', w.owner_pays, 'seats_used', private.seats_used(w.id),
    'listed_at', w.listed_at, 'is_listed', w.is_listed,
    'owner_name', (select display_name from public.workspace_members
                   where workspace_id = w.id and role = 'owner' and status = 'active' limit 1),
    'members', coalesce((select jsonb_agg(display_name order by (role = 'owner') desc, created_at)
                         from public.workspace_members where workspace_id = w.id and status = 'active'), '[]'::jsonb),
    'my_status', case
      when exists (select 1 from public.workspace_members
                   where workspace_id = w.id and user_id = v_uid and status = 'active') then 'member'
      when exists (select 1 from public.join_requests
                   where workspace_id = w.id and user_id = v_uid and status = 'pending') then 'pending' end,
    'my_request_id', (select id from public.join_requests
                      where workspace_id = w.id and user_id = v_uid and status = 'pending'));
end;
$$;

-- ---------------------------------------------------------------- "Meus Grupos"

drop function public.qv_my_workspaces();

create function public.qv_my_workspaces()
returns table (
  id uuid, name text, plan text, status text, max_members integer, owner_pays boolean,
  subscription_name text, monthly_price numeric, currency text, color text,
  category text, is_listed boolean, description text,
  my_role text, my_member_id uuid, scope text, members jsonb, members_count integer, pending_invites integer,
  pending_requests integer,
  tokens_7d bigint, machines_7d integer, weekly_pct numeric, five_pct numeric, last_seen timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare v_uid uuid := private.require_uid();
begin
  return query
  with mine as (
    select m.workspace_id, m.role, m.id as member_id from public.workspace_members m
    where m.user_id = v_uid and m.status = 'active'
  ), scoped as (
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
  select w.id, w.name, w.plan, w.status, w.max_members, w.owner_pays,
         w.subscription_name, w.monthly_price, w.currency, w.color,
         w.category, w.is_listed, w.description,
         mi.role, mi.member_id,
         case when mi.role in ('owner', 'admin') then 'team' else 'self' end,
         coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'name', x.display_name, 'role', x.role)
                                    order by (x.role = 'owner') desc, x.created_at)
                   from public.workspace_members x where x.workspace_id = w.id and x.status = 'active'), '[]'::jsonb),
         (select count(*)::integer from public.workspace_members x where x.workspace_id = w.id and x.status = 'active'),
         (select count(*)::integer from public.workspace_invites i
          where i.workspace_id = w.id and i.accepted_at is null and i.revoked_at is null),
         case when mi.role in ('owner', 'admin') then
           (select count(*)::integer from public.join_requests r where r.workspace_id = w.id and r.status = 'pending')
         else 0 end,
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
  public.qv_create_workspace(text, text, text, numeric, text, text, text, boolean, text, integer, boolean),
  public.qv_update_workspace(uuid, text, text, numeric, text, text, text, boolean, text, integer, boolean),
  public.qv_join_preview(text),
  public.qv_market_list(text, text),
  public.qv_market_group(uuid),
  public.qv_my_workspaces()
to authenticated;
