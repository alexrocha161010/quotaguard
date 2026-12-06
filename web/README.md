# QuotaVisor web

- `/` e `/pt/` — página de vendas estática (SEO: canonical, hreflang, JSON-LD, sitemap).
- `/app/` — painel React: login por link no e-mail, equipes, membros, chaves de coleta, super admin.

```bash
npm install
npm run dev        # http://localhost:5173
```

Deploy: Cloudflare Pages com build `npm run build`, pasta `web/dist`, raiz `web`.
Ao ligar o domínio, trocar `site_url` em `cloud/supabase/config.toml` e rodar `supabase config push`.

## Liberar super admin (SQL Editor, depois do 1º login)

```sql
insert into platform_admins (user_id) select id from auth.users where email = 'seu@email';
```
