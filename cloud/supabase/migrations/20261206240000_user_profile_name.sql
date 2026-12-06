-- QuotaVisor — Fase 7: nome automático da conta (sem pedir "Seu nome" ao criar/entrar em grupos).

create or replace function private.my_name()
returns text language sql stable security definer set search_path = '' as $$
  select left(coalesce(
    nullif(btrim(u.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(u.raw_user_meta_data ->> 'name'), ''),
    nullif(btrim((select m.display_name from public.workspace_members m
                  where m.user_id = u.id and m.status = 'active'
                  order by m.created_at desc limit 1)), ''),
    split_part(lower(u.email), '@', 1)
  ), 80)
  from auth.users u where u.id = (select auth.uid());
$$;

-- Sincroniza o nome da conta nos grupos em que o usuário participa.
create or replace function public.qv_sync_my_name(p_name text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_uid  uuid := private.require_uid();
  v_name text := left(nullif(btrim(p_name), ''), 80);
begin
  if v_name is null then raise exception 'name_required' using errcode = '22023'; end if;
  update public.workspace_members set display_name = v_name
  where user_id = v_uid and status = 'active';
end;
$$;

-- Atualiza RPCs de criação/entrada para usar private.my_name() como padrão.
create or replace function public.qv_create_workspace(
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
  values (v_ws, v_uid, left(coalesce(nullif(btrim(p_display_name), ''), private.my_name()), 80), 'owner');
  return v_ws;
end;
$$;

create or replace function public.qv_request_join(
  p_workspace_id uuid, p_display_name text default null, p_message text default null, p_contact text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_uid();
  v_email text := private.my_email();
  w       record;
  v_id    uuid;
begin
  if v_email is null then raise exception 'email_not_confirmed' using errcode = '42501'; end if;
  select id, max_members, is_listed into w from public.workspaces
  where id = p_workspace_id and status = 'active';
  if w.id is null or not w.is_listed then raise exception 'not_listed' using errcode = 'P0002'; end if;
  if exists (select 1 from public.workspace_members
             where workspace_id = w.id and user_id = v_uid and status = 'active') then
    raise exception 'already_member' using errcode = 'P0001';
  end if;
  select id into v_id from public.join_requests
  where workspace_id = w.id and user_id = v_uid and status = 'pending';
  if v_id is not null then return v_id; end if;
  if private.seats_used(w.id, v_email) >= w.max_members then raise exception 'seat_limit' using errcode = 'P0001'; end if;
  if (select count(*) from public.join_requests where user_id = v_uid and status = 'pending') >= 10 then
    raise exception 'request_limit' using errcode = 'P0001';
  end if;
  if (select count(*) from public.join_requests
      where user_id = v_uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  insert into public.join_requests (workspace_id, user_id, email, display_name, message, contact)
  values (w.id, v_uid, v_email,
          left(coalesce(nullif(btrim(p_display_name), ''), private.my_name()), 80),
          left(nullif(btrim(p_message), ''), 300), left(nullif(btrim(p_contact), ''), 80))
  returning id into v_id;
  return v_id;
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
  values (v_ws.id, v_uid, left(coalesce(nullif(btrim(p_display_name), ''), private.my_name()), 80), 'member')
  on conflict (workspace_id, user_id) do update
    set status = 'active',
        display_name = coalesce(nullif(btrim(p_display_name), ''), private.my_name(), wm.display_name),
        role = case when wm.role = 'owner' then 'owner' else 'member' end;
  update public.workspace_invites set accepted_at = now()
  where workspace_id = v_ws.id and email = v_email and accepted_at is null and revoked_at is null;
  return v_ws.id;
end;
$$;

create or replace function public.qv_accept_invites()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_uid   uuid := private.require_uid();
  v_email text := private.my_email();
  v_name  text := private.my_name();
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
    values (v_inv.workspace_id, v_uid, left(coalesce(nullif(btrim(v_name), ''), split_part(v_email, '@', 1)), 80), v_inv.role)
    on conflict (workspace_id, user_id) do update
      set status = 'active',
          role = case when wm.role = 'owner' then 'owner' else excluded.role end;
    update public.workspace_invites set accepted_at = now() where id = v_inv.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

revoke execute on all functions in schema public  from public, anon;
revoke execute on all functions in schema private from public, anon;

grant execute on function public.qv_sync_my_name(text) to authenticated;
