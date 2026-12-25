import postgres from "npm:postgres@3.4.7";

const url = Deno.env.get("SUPABASE_DB_URL");
if (!url) throw new Error("Database unavailable");
const sql = postgres(url, { max: 1, prepare: false, idle_timeout: 10, connect_timeout: 10 });
const origin = "https://jpwoong-cmyk.github.io";
const headers = {
  "Content-Type": "application/json", "Cache-Control": "no-store",
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "content-type,x-pu-session",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
  "Vary": "Origin", "X-Content-Type-Options": "nosniff"
};
const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers });

Deno.serve(async req => {
  if (req.headers.get("origin") && req.headers.get("origin") !== origin) return reply({ error: "Origin not permitted." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply({ error: "Method not allowed." }, 405);
  const token = req.headers.get("x-pu-session") || "";
  if (!/^[a-f0-9]{64}$/.test(token)) return reply({ error: "Please sign in." }, 401);
  try {
    const raw = await req.text();
    if (raw.length > 256) return reply({ error: "Invalid request." }, 400);
    let input;
    try { input = JSON.parse(raw); } catch { return reply({ error: "Invalid request." }, 400); }
    // No client-supplied user IDs, amounts, rewards or purchases are accepted.
    if (!input || input.action !== "get" || Object.keys(input).length !== 1) return reply({ error: "Unsupported wallet action." }, 400);
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("pu-session:" + token))), b => b.toString(16).padStart(2, "0")).join("");
    const data = await sql.begin(async tx => {
      const [user] = await tx`select u.id from pokeruniverse.user_sessions s join pokeruniverse.users u on u.id=s.user_id
        where s.token_hash=${hash} and s.expires_at>now() limit 1 for share of s`;
      if (!user) return null;
      // New accounts receive an empty wallet on first authenticated access.
      await tx`insert into pokeruniverse.player_wallets(user_id) values (${user.id}) on conflict do nothing`;
      await tx`select user_id from pokeruniverse.player_wallets where user_id=${user.id} for share`;
      const [total] = await tx`select coalesce(sum(delta),0)::text as balance from pokeruniverse.credit_ledger where user_id=${user.id}`;
      const balance = Number(total.balance);
      if (!Number.isSafeInteger(balance) || balance < 0) throw new Error("Invalid ledger balance");
      const activity = await tx`select delta,reason,created_at from pokeruniverse.credit_ledger where user_id=${user.id} order by created_at desc,id desc limit 20`;
      return { user_id: user.id, balance, activity };
    });
    return data ? reply(data) : reply({ error: "Please sign in again." }, 401);
  } catch (e) {
    console.error("Wallet service failed", e instanceof Error ? e.name : "UnknownError");
    return reply({ error: "Wallet unavailable. Please try again." }, 503);
  }
});
