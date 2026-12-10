-- QuotaVisor — (1) chave do grupo copiável depois de criada; (2) resumo do grupo para o plugin;
-- (3) uso desde um instante (ciclo semanal da cota: da última renovação até agora).

-- (1) A chave do grupo é distribuída a todos os membros (vai no prompt de instalação),
-- então o admin precisa conseguir copiá-la de novo. Guarda o texto numa coluna sem grant
-- para `authenticated`; só sai pela RPC abaixo, e só para admin do grupo.
alter table public.workspace_tokens add column if not exists token_plain text;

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
  insert into public.workspace_tokens (workspace_id, token_hash, token_prefix, label, token_plain)
  values (
    p_workspace_id,
    encode(extensions.digest(v_token, 'sha256'), 'hex'),
    left(v_token, 11),
    left(nullif(btrim(p_label), ''), 80),
    v_token
  );
  return v_token;
end;
$$;

-- Chave ativa mais recente que ainda pode ser copiada (null = criar uma nova).
create or replace function public.qv_get_group_token(p_workspace_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_uid();
  if not private.is_workspace_admin(p_workspace_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (
    select wt.token_plain from public.workspace_tokens wt
    where wt.workspace_id = p_workspace_id and wt.revoked_at is null and wt.token_plain is not null
    order by wt.created_at desc limit 1
  );
end;
$$;

-- Chave antiga sem texto guardado: o plugin a manda junto (só ela confere com o hash).
create or replace function public.qg_store_group_token_plain(p_token text)
returns void language sql security definer set search_path = '' as $$
  update public.workspace_tokens
  set token_plain = p_token
  where token_plain is null and revoked_at is null
    and p_token ~ '^qvg_[0-9a-f]{48}$'
    and token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

-- (2) Resumo do grupo para o painel do plugin: consumo e cota de cada membro.
-- Só para quem é membro ativo (token individual, ou chave do grupo + e-mail de membro).
-- Sem p_days: ciclo semanal atual (renovação semanal mais recente do próprio membro, ou do grupo, menos 7 dias).
create or replace function public.qg_group_summary(p_token_hash text, p_email text default null, p_days integer default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_ws    uuid;
  v_me    uuid;
  v_email text := left(lower(nullif(btrim(p_email), '')), 254);
  v_days  integer := case when p_days is null then null else least(greatest(p_days, 1), 90) end;
  v_reset timestamptz;
  v_since timestamptz;
begin
  select m.workspace_id, m.id into v_ws, v_me
  from public.member_tokens t
  join public.workspace_members m on m.id = t.member_id
  join public.workspaces w on w.id = m.workspace_id
  where t.token_hash = p_token_hash and t.revoked_at is null and m.status = 'active' and w.status = 'active';

  if v_ws is null then
    select wt.workspace_id into v_ws
    from public.workspace_tokens wt
    join public.workspaces w on w.id = wt.workspace_id
    where wt.token_hash = p_token_hash and wt.revoked_at is null and w.status = 'active';
    if v_ws is null then return jsonb_build_object('ok', false, 'error', 'invalid_token'); end if;
    select m.id into v_me from public.workspace_members m
    where m.workspace_id = v_ws and m.status = 'active' and lower(m.email) = v_email limit 1;
    if v_me is null then return jsonb_build_object('ok', false, 'error', 'not_member'); end if;
  end if;

  if v_days is null then
    select q.resets_at into v_reset from public.quota_snapshots q
    where q.workspace_id = v_ws and q.window_kind = 'weekly' and q.resets_at > now()
    order by (q.member_id = v_me) desc, q.captured_at desc limit 1;
  end if;
  v_since := case when v_reset is not null then v_reset - interval '7 days' else now() - make_interval(days => coalesce(v_days, 7)) end;

  return jsonb_build_object(
    'ok', true,
    'group', (select w.name from public.workspaces w where w.id = v_ws),
    'days', v_days,
    'since', v_since,
    'resets_at', v_reset,
    'members', coalesce((
      select jsonb_agg(x order by (x ->> 'tokens')::bigint desc, x ->> 'name')
      from (
        select jsonb_build_object(
          'name', m.display_name,
          'me', m.id = v_me,
          'tokens', coalesce(u.tokens, 0),
          'calls', coalesce(u.calls, 0),
          'last', u.last,
          'weekly', qw.remaining_pct,
          'h5', q5.remaining_pct
        ) as x
        from public.workspace_members m
        left join lateral (
          select sum(r.input_tokens + r.output_tokens + r.cache_tokens)::bigint as tokens,
                 sum(r.calls)::bigint as calls, max(r.bucket_start) as last
          from public.usage_rollups r
          where r.member_id = m.id and r.bucket_start >= date_trunc('hour', v_since)
        ) u on true
        left join lateral (
          select q.remaining_pct from public.quota_snapshots q
          where q.member_id = m.id and q.window_kind = 'weekly' and q.captured_at >= now() - interval '8 days'
          order by q.captured_at desc limit 1
        ) qw on true
        left join lateral (
          select q.remaining_pct from public.quota_snapshots q
          where q.member_id = m.id and q.window_kind = '5h' and q.captured_at >= now() - interval '1 day'
          order by q.captured_at desc limit 1
        ) q5 on true
        where m.workspace_id = v_ws and m.status = 'active'
      ) s
    ), '[]'::jsonb)
  );
end;
$$;

-- (3) Uso por dia desde um instante (o site usa para o "Ciclo semanal").
create or replace function public.qv_usage_since(p_workspace_id uuid, p_since timestamptz, p_tz text default 'UTC')
returns table (day date, member_id uuid, model text, category text,
               input_tokens bigint, output_tokens bigint, cache_tokens bigint, calls bigint)
language sql stable security invoker set search_path = '' as $$
  select (u.bucket_start at time zone p_tz)::date, u.member_id, u.model, u.category,
         sum(u.input_tokens)::bigint, sum(u.output_tokens)::bigint, sum(u.cache_tokens)::bigint, sum(u.calls)::bigint
  from public.usage_rollups u
  where u.workspace_id = p_workspace_id
    and u.bucket_start >= greatest(date_trunc('hour', p_since), now() - interval '90 days')
  group by 1, 2, 3, 4;
$$;
revoke execute on function public.qv_usage_since(uuid, timestamptz, text) from public, anon;
grant execute on function public.qv_usage_since(uuid, timestamptz, text) to authenticated;

revoke execute on function public.qv_get_group_token(uuid) from public, anon;
grant execute on function public.qv_get_group_token(uuid) to authenticated;
revoke execute on function public.qg_store_group_token_plain(text) from public, anon, authenticated;
grant execute on function public.qg_store_group_token_plain(text) to service_role;
revoke execute on function public.qg_group_summary(text, text, integer) from public, anon, authenticated;
grant execute on function public.qg_group_summary(text, text, integer) to service_role;
