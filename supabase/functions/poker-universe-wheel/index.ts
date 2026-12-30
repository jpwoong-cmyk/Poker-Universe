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
    if (raw.length > 16384) return reply({ error: "Invalid request." }, 400);
    let input;
    try { input = JSON.parse(raw); } catch { return reply({ error: "Invalid request." }, 400); }
    if (!['list','board','leave','voice','sync','signal'].includes(input?.action)
      || (input.action==='board' && (!Number.isInteger(input.cabin) || input.cabin<1 || input.cabin>8)))
      return reply({error:'Invalid request.'},400);
    if (input.action==='signal') {
      const s = input.sdp?.sdp;
      if (typeof s!=='string' || !s.startsWith('v=0') || !/^m=audio /m.test(s) || /^m=(?!audio )/m.test(s) || s.length>12288)
        return reply({error:'Invalid audio session.'},400);
      input.sdp = {type:input.sdp.type, sdp:s};
    }
    const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pu-session:'+token))),b=>b.toString(16).padStart(2,'0')).join('');
    const [{result}] = await sql`select pokeruniverse.wheel(${hash},${sql.json(input)}) as result`;
    return reply(result,result.status || (result.error ? 409 : 200));
  } catch {
    return reply({error:'The wheel is temporarily unavailable. Please retry.'},503);
  }
});
