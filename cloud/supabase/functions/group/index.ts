// QuotaVisor — resumo do grupo para o painel do plugin (consumo e cota de cada membro).
// Auth: `Authorization: Bearer qg_…|qvg_…`. Corpo: { email?, days?, since? } (email = conta do Antigravity; obrigatório com qvg_).
import { createClient } from "npm:@supabase/supabase-js@2";

const TOKEN_RE = /^(?:qg|qvg)_[0-9a-f]{48}$/;
const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!TOKEN_RE.test(token)) return json({ ok: false, error: "invalid_token" }, 401);
  let body: Record<string, unknown> = {};
  try { body = JSON.parse((await req.text()).slice(0, 4000) || "{}"); } catch { /* corpo vazio */ }

  const since = typeof body.since === "string" && !Number.isNaN(Date.parse(body.since)) ? body.since : null;
  const { data, error } = await supabase.rpc("qg_group_summary", {
    p_token_hash: await sha256Hex(token),
    p_email: typeof body.email === "string" ? body.email : null,
    p_days: Number(body.days) || null, // sem days/since = ciclo semanal atual
    p_since: since,
  });
  if (error) { console.error("qg_group_summary", error); return json({ ok: false, error: "server_error" }, 500); }
  if (!data?.ok) return json(data ?? { ok: false, error: "invalid_token" }, data?.error === "not_member" ? 403 : 401);
  // chave do grupo criada antes de dar para copiar: guarda o texto (só grava se confere com o hash)
  if (token.startsWith("qvg_")) await supabase.rpc("qg_store_group_token_plain", { p_token: token });
  return json(data);
});
