-- QuotaVisor — Chave única do grupo (`qvg_...`) + vínculo automático por e-mail.
-- Qualquer membro que enviar com a chave do grupo + e-mail da conta Antigravity
-- é encontrado ou criado automaticamente em `workspace_members`.

alter table public.workspace_members
  add column if not exists email text;

create unique index if not exists workspace_members_ws_email_uidx
  on public.workspace_members (workspace_id, lower(email))
  where email is not null;

-- Chave compartilhada do grupo: só o hash fica no banco; o texto aparece uma vez ao criar.
create table if not exists public.workspace_tokens (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references public.workspaces (id) on delete cascade,
  token_hash    text not null unique,
  token_prefix  text not null,
  label         text check (char_length(label) <= 80),
  created_at    timestamptz not null default now(),
  last_used_at  timestamptz,
  revoked_at    timestamptz
);
create index if not exists workspace_tokens_ws_idx on public.workspace_tokens (workspace_id);

alter table public.workspace_tokens enable row level security;

drop policy if exists "admin vê chaves do grupo" on public.workspace_tokens;
create policy "admin vê chaves do grupo" on public.workspace_tokens
  for select to authenticated using ((select private.is_workspace_admin(workspace_id)));

grant select (id, workspace_id, token_prefix, label, created_at, last_used_at, revoked_at)
  on public.workspace_tokens to authenticated;
grant all on public.workspace_tokens to service_role;

-- Gera uma chave única do grupo (`qvg_...`). Máximo de 5 ativas por grupo.
create or replace function public.qv_create_group_token(p_workspace_id uuid, p_label text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_token text := 'qvg_' || encode(extensions.gen_random_bytes(24), 'hex');
begin
  perform private.require_uid();
  if not private.is_workspace_admin(p_workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not exists (select 1 from public.workspaces where id = p_workspace_id and status = 'active') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if (select count(*) from public.workspace_tokens where workspace_id = p_workspace_id and revoked_at is null) >= 5 then
    raise exception 'token_limit' using errcode = 'P0001';
  end if;
  insert into public.workspace_tokens (workspace_id, token_hash, token_prefix, label)
  values (
    p_workspace_id,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    left(v_token, 11),
    left(nullif(btrim(p_label), ''), 80)
  );
  return v_token;
end;
$$;

create or replace function public.qv_revoke_group_token(p_token_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_ws uuid;
begin
  perform private.require_uid();
  select workspace_id into v_ws from public.workspace_tokens where id = p_token_id;
  if v_ws is null or not private.is_workspace_admin(v_ws) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.workspace_tokens set revoked_at = now() where id = p_token_id and revoked_at is null;
end;
$$;

-- Quando o usuário entra no QuotaVisor, vincula automaticamente linhas criadas pelo e-mail dele.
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

  -- Vincula membros criados automaticamente pela chave do grupo (`user_id` ainda nulo).
  update public.workspace_members
  set user_id = v_uid,
      display_name = coalesce(nullif(btrim(v_name), ''), display_name)
  where user_id is null
    and lower(email) = lower(v_email)
    and not exists (
      select 1 from public.workspace_members wm2
      where wm2.workspace_id = workspace_members.workspace_id and wm2.user_id = v_uid
    );

  for v_inv in
    select i.id, i.workspace_id, i.role from public.workspace_invites i
    join public.workspaces w on w.id = i.workspace_id
    where i.email = v_email and i.accepted_at is null and i.revoked_at is null and w.status = 'active'
    for update of i
  loop
    insert into public.workspace_members as wm (workspace_id, user_id, email, display_name, role)
    values (v_inv.workspace_id, v_uid, lower(v_email), left(coalesce(nullif(btrim(v_name), ''), split_part(v_email, '@', 1)), 80), v_inv.role)
    on conflict (workspace_id, user_id) do update
      set status = 'active',
          email = coalesce(wm.email, excluded.email),
          role = case when wm.role = 'owner' then 'owner' else excluded.role end;
    update public.workspace_invites set accepted_at = now() where id = v_inv.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end;
$$;

-- Ingestão aceita `qg_...` (token individual) ou `qvg_...` (chave do grupo + e-mail).
create or replace function public.qg_ingest(p_token_hash text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_member_id    uuid;
  v_workspace_id uuid;
  v_is_group     boolean := false;
  v_email        text;
  v_uid          uuid;
  v_name         text;
  v_display      text;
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
    select wt.workspace_id into v_workspace_id
    from public.workspace_tokens wt
    join public.workspaces w on w.id = wt.workspace_id
    where wt.token_hash = p_token_hash
      and wt.revoked_at is null
      and w.status = 'active';

    if v_workspace_id is null then
      return jsonb_build_object('ok', false, 'error', 'invalid_token');
    end if;

    v_is_group := true;
    v_email := left(lower(nullif(btrim(p_payload ->> 'email'), '')), 254);
    if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
      return jsonb_build_object('ok', false, 'error', 'email_required');
    end if;

    -- Procura membro existente por e-mail salvo ou por usuário Auth com esse e-mail.
    select m.id into v_member_id
    from public.workspace_members m
    where m.workspace_id = v_workspace_id
      and m.status = 'active'
      and lower(m.email) = v_email
    limit 1;

    if v_member_id is null then
      select u.id, nullif(btrim(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name')), '')
      into v_uid, v_name
      from auth.users u
      where lower(u.email) = v_email
      limit 1;

      if v_uid is not null then
        select m.id into v_member_id
        from public.workspace_members m
        where m.workspace_id = v_workspace_id and m.user_id = v_uid
        limit 1;

        if v_member_id is not null then
          update public.workspace_members
          set email = coalesce(email, v_email), status = 'active'
          where id = v_member_id;
        end if;
      end if;
    end if;

    -- Só aceita se o e-mail já for membro ativo ou tiver convite ativo em workspace_invites.
    if v_member_id is null then
      if not exists (
        select 1 from public.workspace_invites i
        where i.workspace_id = v_workspace_id
          and lower(i.email) = v_email
          and i.revoked_at is null
      ) then
        return jsonb_build_object('ok', false, 'error', 'email_not_invited');
      end if;

      v_display := left(coalesce(
        nullif(btrim(p_payload ->> 'display_name'), ''),
        v_name,
        split_part(v_email, '@', 1)
      ), 80);

      if v_uid is not null then
        insert into public.workspace_members as wm (workspace_id, user_id, email, display_name, role, status)
        values (v_workspace_id, v_uid, v_email, v_display, 'member', 'active')
        on conflict (workspace_id, user_id) do update
          set email = coalesce(wm.email, excluded.email), status = 'active'
        returning id into v_member_id;
      else
        insert into public.workspace_members (workspace_id, user_id, email, display_name, role, status)
        values (v_workspace_id, null, v_email, v_display, 'member', 'active')
        on conflict do nothing
        returning id into v_member_id;

        if v_member_id is null then
          select m.id into v_member_id
          from public.workspace_members m
          where m.workspace_id = v_workspace_id and lower(m.email) = v_email
          limit 1;
        end if;
      end if;

      update public.workspace_invites
      set accepted_at = coalesce(accepted_at, now())
      where workspace_id = v_workspace_id and lower(email) = v_email and revoked_at is null;
    end if;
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

  if v_is_group then
    update public.workspace_tokens set last_used_at = now() where token_hash = p_token_hash;
  else
    update public.member_tokens set last_used_at = now() where token_hash = p_token_hash;
  end if;

  return jsonb_build_object('ok', true, 'rollups', v_rollups, 'quota', v_quota);
end;
$$;

revoke execute on function public.qv_create_group_token(uuid, text) from public, anon;
revoke execute on function public.qv_revoke_group_token(uuid) from public, anon;
revoke execute on function public.qg_ingest(text, jsonb) from public, anon, authenticated;

grant execute on function public.qv_create_group_token(uuid, text) to authenticated;
grant execute on function public.qv_revoke_group_token(uuid) to authenticated;
grant execute on function public.qg_ingest(text, jsonb) to service_role;
