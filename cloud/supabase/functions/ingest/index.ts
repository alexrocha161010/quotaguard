// QuotaGuard Cloud — recebe o lote do coletor (sidecar do plugin).
// Auth: `Authorization: Bearer qg_<48 hex>` (token do membro, não JWT).
// Corpo: { machine_id, rollups: [{bucket_start, model, category, input_tokens,
//          output_tokens, cache_tokens, calls}], quota: [{window_kind, remaining_pct,
//          resets_at, captured_at}] }
import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_BYTES = 256_000;
const MAX_ROWS = 2_000;
const TOKEN_RE = /^(?:qg|qvg)_[0-9a-f]{48}$/;

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!TOKEN_RE.test(token)) return json({ ok: false, error: "invalid_token" }, 401);

  const raw = await req.text();
  if (raw.length > MAX_BYTES) return json({ ok: false, error: "payload_too_large" }, 413);

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }
  const rollups = payload?.rollups ?? [];
  const quota = payload?.quota ?? [];
  if (!Array.isArray(rollups) || !Array.isArray(quota)) {
    return json({ ok: false, error: "invalid_shape" }, 400);
  }
  if (rollups.length + quota.length > MAX_ROWS) {
    return json({ ok: false, error: "too_many_rows" }, 413);
  }

  const { data, error } = await supabase.rpc("qg_ingest", {
    p_token_hash: await sha256Hex(token),
    p_payload: {
      machine_id: payload.machine_id,
      email: payload.email,
      display_name: payload.display_name,
      rollups,
      quota,
    },
  });

  if (error) {
    // 22xxx = dado inválido (data, número) vindo do coletor.
    const bad = typeof error.code === "string" && error.code.startsWith("22");
    if (!bad) console.error("qg_ingest", error);
    return json({ ok: false, error: bad ? "invalid_data" : "server_error" }, bad ? 400 : 500);
  }
  if (!data?.ok) {
    const status = data?.error === "email_required" ? 400 : data?.error === "email_not_invited" ? 403 : 401;
    return json(data ?? { ok: false, error: "invalid_token" }, status);
  }
  return json(data);
});
