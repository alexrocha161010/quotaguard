# QuotaGuard Cloud (Pro)

Backend opcional do QuotaGuard: projeto Supabase `quotaguard-cloud`
(ref `htksfxaqzsbwkbaklprf`, São Paulo). O plugin Free não depende disto.

- `supabase/migrations/` — tabelas, RLS e `qg_ingest`.
- `supabase/functions/ingest/` — recebe o lote do coletor (token `qg_…`).

## Publicar

```bash
cd cloud
supabase link --project-ref htksfxaqzsbwkbaklprf   # pede a senha do banco
supabase db push
supabase functions deploy ingest --project-ref htksfxaqzsbwkbaklprf
```

## Piloto: criar grupo, membro e token (SQL Editor)

```sql
with ws as (insert into workspaces (name) values ('Piloto') returning id)
insert into workspace_members (workspace_id, display_name, role)
select id, 'Alex', 'owner' from ws returning id;

select private.create_member_token('<id do membro>', 'MacBook');  -- mostra o token UMA vez
```

## Testar

```bash
curl -s -X POST https://htksfxaqzsbwkbaklprf.supabase.co/functions/v1/ingest \
  -H "Authorization: Bearer qg_..." -H "Content-Type: application/json" \
  -d '{"machine_id":"mac-1","rollups":[{"bucket_start":"2026-12-06T12:00:00Z","model":"gemini-3-pro","category":"code","input_tokens":1200,"output_tokens":300,"calls":2}],"quota":[{"window_kind":"weekly","remaining_pct":72.5,"captured_at":"2026-12-06T12:05:00Z"}]}'
```
