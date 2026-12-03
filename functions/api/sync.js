// /api/sync — ilerlemenin bulut kopyası (Cloudflare Pages Functions + D1).
// Gerekenler (Pages projesi > Settings):
//   - D1 bağlantısı, değişken adı: DB
//   - Gizli değişken (secret): EZBER_SIFRE — uygulamada girilecek senkron şifresi
// GET  -> { docs: { id: body } }
// PUT  { set: { id: body }, del: [id] } -> { ok: true }

const ID = /^[a-z0-9-]{1,40}$/;
const MAX_BODY = 4 * 1024 * 1024;
let tableReady = false;

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store' } });

async function sameSecret(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const u = new Uint8Array(x);
  const v = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < u.length; i++) diff |= u[i] ^ v[i];
  return diff === 0;
}

async function guard(request, env) {
  if (!env.DB || !env.EZBER_SIFRE) return json({ error: 'Senkron ayarlanmamış.' }, 503);
  const auth = request.headers.get('authorization') || '';
  const given = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!given || !(await sameSecret(given, String(env.EZBER_SIFRE)))) {
    await new Promise((r) => setTimeout(r, 400)); // tahmin denemelerini yavaşlat
    return json({ error: 'Şifre yanlış.' }, 401);
  }
  if (!tableReady) {
    await env.DB.prepare(
      'CREATE TABLE IF NOT EXISTS docs (id TEXT PRIMARY KEY, body TEXT NOT NULL, updated INTEGER NOT NULL)',
    ).run();
    tableReady = true;
  }
  return null;
}

export async function onRequestGet({ request, env }) {
  const denied = await guard(request, env);
  if (denied) return denied;
  const { results } = await env.DB.prepare('SELECT id, body FROM docs').all();
  const docs = {};
  for (const row of results) docs[row.id] = JSON.parse(row.body);
  return json({ docs });
}

export async function onRequestPut({ request, env }) {
  const denied = await guard(request, env);
  if (denied) return denied;
  const text = await request.text();
  if (text.length > MAX_BODY) return json({ error: 'Çok büyük.' }, 413);
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    return json({ error: 'Geçersiz veri.' }, 400);
  }
  const set = payload && typeof payload.set === 'object' && payload.set ? payload.set : {};
  const del = Array.isArray(payload?.del) ? payload.del : [];
  const now = Date.now();
  const stmts = [];
  for (const [id, body] of Object.entries(set)) {
    if (!ID.test(id) || !body || typeof body !== 'object') return json({ error: 'Geçersiz doküman: ' + id }, 400);
    stmts.push(
      env.DB.prepare(
        'INSERT INTO docs (id, body, updated) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET body = ?2, updated = ?3',
      ).bind(id, JSON.stringify(body), now),
    );
  }
  for (const id of del) {
    if (typeof id !== 'string' || !ID.test(id)) return json({ error: 'Geçersiz doküman.' }, 400);
    stmts.push(env.DB.prepare('DELETE FROM docs WHERE id = ?1').bind(id));
  }
  if (stmts.length) await env.DB.batch(stmts);
  return json({ ok: true });
}
