-- Permite filtrar o resumo do grupo por instante exato (`p_since`, ex: meia-noite local para "Hoje").
drop function if exists public.qg_group_summary(text, text, integer);

create or replace function public.qg_group_summary(
  p_token_hash text,
  p_email text default null,
  p_days integer default null,
  p_since timestamptz default null
)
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

  if p_since is not null then
    v_since := greatest(p_since, now() - interval '90 days');
  else
    if v_days is null then
      select q.resets_at into v_reset from public.quota_snapshots q
      where q.workspace_id = v_ws and q.window_kind = 'weekly' and q.resets_at > now()
      order by (q.member_id = v_me) desc, q.captured_at desc limit 1;
    end if;
    v_since := case when v_reset is not null then v_reset - interval '7 days' else now() - make_interval(days => coalesce(v_days, 7)) end;
  end if;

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

revoke execute on function public.qg_group_summary(text, text, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.qg_group_summary(text, text, integer, timestamptz) to service_role;
