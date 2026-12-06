-- QuotaVisor — Fase 6: planos por usuário (free = 1, organizer = 3, pro = ilimitado),
-- dados de pagamento do grupo (dia de vencimento + Pix/instruções) e controle mensal de cotas (`seat_payments`).

-- ---------------------------------------------------------------- planos por usuário

create table public.account_plans (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  tier       text not null default 'free' check (tier in ('free', 'organizer', 'pro')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.account_plans enable row level security;
create policy "usuário ou super admin vê plano" on public.account_plans
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_platform_admin()));

grant select on public.account_plans to authenticated;

create or replace function private.user_tier(p_uid uuid)
returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select tier from public.account_plans where user_id = p_uid), 'free');
$$;

create or replace function private.tier_group_limit(p_tier text)
returns integer language sql immutable set search_path = '' as $$
  select case p_tier when 'pro' then 1000 when 'organizer' then 3 else 1 end;
$$;

create or replace function public.qv_my_plan()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_uid();
  v_tier  text := private.user_tier(v_uid);
  v_owned integer;
begin
  select count(*)::integer into v_owned
  from public.workspace_members m
  join public.workspaces w on w.id = m.workspace_id
  where m.user_id = v_uid and m.role = 'owner' and m.status = 'active' and w.status = 'active';
  return jsonb_build_object(
    'tier', v_tier,
    'limit', private.tier_group_limit(v_tier),
    'owned_groups', v_owned
  );
end;
$$;

-- ---------------------------------------------------------------- dados de cobrança do grupo

alter table public.workspaces
  add column billing_day  integer check (billing_day is null or billing_day between 1 and 31),
  add column payment_info text check (char_length(payment_info) <= 240);

-- Apenas membros veem `payment_info` (via RLS de workspaces). Vitrine não expõe.
grant select (billing_day, payment_info) on public.workspaces to authenticated;

drop function public.qv_create_workspace(text, text, text, numeric, text, text, text, boolean, text, integer, boolean);

create function public.qv_create_workspace(
  p_name text, p_display_name text default null, p_subscription_name text default null,
  p_monthly_price numeric default null, p_currency text default 'BRL', p_color text default 'teal',
  p_category text default null, p_is_listed boolean default false, p_description text default null,
  p_max_members integer default null, p_owner_pays boolean default true,
  p_billing_day integer default null, p_payment_info text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_uid();
  v_email text := private.my_email();
  v_tier  text;
  v_limit integer;
  v_ws    uuid;
begin
  if v_email is null then raise exception 'email_not_confirmed' using errcode = '42501'; end if;
  if nullif(btrim(p_name), '') is null then raise exception 'name_required' using errcode = '22023'; end if;
  if p_max_members is not null and p_max_members not between 2 and 20 then
    raise exception 'seats_range' using errcode = '22023';
  end if;
  if p_billing_day is not null and p_billing_day not between 1 and 31 then
    raise exception 'billing_day_range' using errcode = '22023';
  end if;

  v_tier := private.user_tier(v_uid);
  v_limit := private.tier_group_limit(v_tier);
  if (select count(*) from public.workspace_members m
      join public.workspaces w on w.id = m.workspace_id
      where m.user_id = v_uid and m.role = 'owner' and m.status = 'active' and w.status = 'active') >= v_limit then
    raise exception 'workspace_limit_%', v_tier using errcode = 'P0001';
  end if;

  insert into public.workspaces (name, created_by, subscription_name, monthly_price, currency, color,
                                 category, is_listed, description, listed_at, max_members, owner_pays,
                                 billing_day, payment_info)
  values (left(btrim(p_name), 80), v_uid, left(nullif(btrim(p_subscription_name), ''), 60),
          p_monthly_price, coalesce(p_currency, 'BRL'), coalesce(p_color, 'teal'),
          coalesce(p_category, 'assistants'), coalesce(p_is_listed, false),
          left(nullif(btrim(p_description), ''), 400),
          case when p_is_listed then now() end, coalesce(p_max_members, 6), coalesce(p_owner_pays, true),
          p_billing_day, left(nullif(btrim(p_payment_info), ''), 240))
  returning id into v_ws;
  insert into public.workspace_members (workspace_id, user_id, display_name, role)
  values (v_ws, v_uid, left(coalesce(nullif(btrim(p_display_name), ''), split_part(v_email, '@', 1)), 80), 'owner');
  return v_ws;
end;
$$;

drop function public.qv_update_workspace(uuid, text, text, numeric, text, text, text, boolean, text, integer, boolean);

create function public.qv_update_workspace(
  p_workspace_id uuid, p_name text, p_subscription_name text, p_monthly_price numeric,
  p_currency text, p_color text,
  p_category text default null, p_is_listed boolean default null, p_description text default null,
  p_max_members integer default null, p_owner_pays boolean default null,
  p_billing_day integer default null, p_payment_info text default null,
  p_clear_billing_day boolean default false)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_uid();
  if not private.is_workspace_admin(p_workspace_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if nullif(btrim(p_name), '') is null then raise exception 'name_required' using errcode = '22023'; end if;
  if p_max_members is not null then
    if p_max_members not between 2 and 20 then raise exception 'seats_range' using errcode = '22023'; end if;
    if p_max_members < private.seats_used(p_workspace_id) then raise exception 'seats_below_used' using errcode = 'P0001'; end if;
  end if;
  if p_billing_day is not null and p_billing_day not between 1 and 31 then
    raise exception 'billing_day_range' using errcode = '22023';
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
    owner_pays        = coalesce(p_owner_pays, owner_pays),
    billing_day       = case when p_clear_billing_day then null else coalesce(p_billing_day, billing_day) end,
    payment_info      = case when p_payment_info is null then payment_info else left(nullif(btrim(p_payment_info), ''), 240) end
  where id = p_workspace_id;
end;
$$;

-- ---------------------------------------------------------------- controle mensal de pagamentos

create table public.seat_payments (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  member_id    uuid not null references public.workspace_members (id) on delete cascade,
  month_key    text not null check (month_key ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  status       text not null default 'pending' check (status in ('pending', 'paid')),
  amount       numeric(10, 2) check (amount is null or amount >= 0),
  paid_at      timestamptz,
  note         text check (char_length(note) <= 160),
  updated_by   uuid references auth.users (id) on delete set null,
  updated_at   timestamptz not null default now(),
  unique (workspace_id, member_id, month_key)
);
create index seat_payments_ws_month_idx on public.seat_payments (workspace_id, month_key);

alter table public.seat_payments enable row level security;
create policy "admin vê todos ou membro vê o próprio" on public.seat_payments
  for select to authenticated
  using (private.is_workspace_admin(workspace_id) or private.is_self_member(member_id));

grant select on public.seat_payments to authenticated;

create or replace function public.qv_set_seat_payment(
  p_workspace_id uuid, p_member_id uuid, p_month_key text, p_status text,
  p_amount numeric default null, p_note text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := private.require_uid();
begin
  if not private.is_workspace_admin(p_workspace_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_month_key !~ '^\d{4}-(0[1-9]|1[0-2])$' then raise exception 'invalid_month' using errcode = '22023'; end if;
  if p_status not in ('pending', 'paid') then raise exception 'invalid_status' using errcode = '22023'; end if;
  if not exists (select 1 from public.workspace_members
                 where id = p_member_id and workspace_id = p_workspace_id and status = 'active') then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  insert into public.seat_payments (workspace_id, member_id, month_key, status, amount, paid_at, note, updated_by, updated_at)
  values (
    p_workspace_id, p_member_id, p_month_key, p_status, p_amount,
    case when p_status = 'paid' then now() else null end,
    left(nullif(btrim(p_note), ''), 160), v_uid, now()
  )
  on conflict (workspace_id, member_id, month_key) do update set
    status     = excluded.status,
    amount     = coalesce(excluded.amount, seat_payments.amount),
    paid_at    = case when excluded.status = 'paid' then coalesce(seat_payments.paid_at, now()) else null end,
    note       = case when p_note is null then seat_payments.note else excluded.note end,
    updated_by = v_uid,
    updated_at = now();
end;
$$;

-- ---------------------------------------------------------------- super admin: usuários e planos

create or replace function public.qv_admin_users()
returns table (
  id uuid, email text, created_at timestamptz, tier text,
  owned_groups bigint, member_groups bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query
  select u.id, u.email::text, u.created_at,
         coalesce(p.tier, 'free'),
         (select count(*) from public.workspace_members m join public.workspaces w on w.id = m.workspace_id
          where m.user_id = u.id and m.role = 'owner' and m.status = 'active' and w.status = 'active'),
         (select count(*) from public.workspace_members m
          where m.user_id = u.id and m.status = 'active')
  from auth.users u
  left join public.account_plans p on p.user_id = u.id
  order by u.created_at desc;
end;
$$;

create or replace function public.qv_admin_set_user_tier(p_user_id uuid, p_tier text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid    uuid := private.require_platform_admin();
  v_before text := private.user_tier(p_user_id);
begin
  if p_tier not in ('free', 'organizer', 'pro') then raise exception 'invalid_tier' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users where id = p_user_id) then raise exception 'not_found' using errcode = 'P0002'; end if;

  insert into public.account_plans (user_id, tier, updated_at, updated_by)
  values (p_user_id, p_tier, now(), v_uid)
  on conflict (user_id) do update set tier = excluded.tier, updated_at = now(), updated_by = v_uid;

  insert into public.admin_audit_log (actor_id, action, target_id, before, after)
  values (v_uid, 'user.tier.update', p_user_id, jsonb_build_object('tier', v_before), jsonb_build_object('tier', p_tier));
end;
$$;

-- ---------------------------------------------------------------- permissões

revoke execute on all functions in schema public  from public, anon;
revoke execute on all functions in schema private from public, anon;

grant execute on function
  public.qv_my_plan(),
  public.qv_create_workspace(text, text, text, numeric, text, text, text, boolean, text, integer, boolean, integer, text),
  public.qv_update_workspace(uuid, text, text, numeric, text, text, text, boolean, text, integer, boolean, integer, text, boolean),
  public.qv_set_seat_payment(uuid, uuid, text, text, numeric, text),
  public.qv_admin_users(),
  public.qv_admin_set_user_tier(uuid, text)
to authenticated;
