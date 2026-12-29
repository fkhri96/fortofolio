/**
 * api/comments.js: buku tamu untuk hosting Vercel (pengganti comments.php, yang butuh PHP).
 * Aturan dan bentuk jawabannya sama dengan comments.php, jadi script.js bisa memakai keduanya.
 *
 * Komentar disimpan di Upstash Redis. Setelah databasenya disambungkan ke proyek ini di Vercel, alamat dan
 * token-nya (KV_REST_API_URL dan KV_REST_API_TOKEN) terisi sendiri. Sebelum itu, buku tamu disembunyikan.
 *
 * Menghapus komentar: isi environment variable COMMENTS_ADMIN_KEY di Vercel, lalu buka
 * /api/comments?action=delete&id=ID&key=KATASANDI (ID terlihat di /api/comments).
 */
const crypto = require('node:crypto');

const LIST = 'portofolio:comments';
const MAX_NAME = 40;
const MAX_MSG = 500;
const MAX_STORED = 1000;
const COOLDOWN = 30;   // detik jeda antar komentar dari satu IP

// nama variabelnya bisa berawalan lain kalau diatur saat menyambungkan database
function database() {
  const key = Object.keys(process.env).find(n => /(KV_REST_API|REDIS_REST)_URL$/.test(n) && process.env[n.replace(/_URL$/, '_TOKEN')]);
  return key ? { url: process.env[key].replace(/\/+$/, ''), token: process.env[key.replace(/_URL$/, '_TOKEN')] } : null;
}

async function redis(db, commands) {
  const r = await fetch(db.url + '/pipeline', {
    method: 'POST',
    headers: { Authorization: `Bearer ${db.token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(8000),
  });
  const data = await r.json().catch(() => null);
  const bad = Array.isArray(data) ? data.find(x => x.error) : { error: (data && data.error) || `HTTP ${r.status}` };
  if (bad) throw new Error('Redis: ' + bad.error);
  return data.map(x => x.result);
}

const clean = s => String(s ?? '').replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
const length = s => [...s].length;
const same = (a, b) => {
  const h = x => crypto.createHash('sha256').update(String(x)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};
const parse = s => { try { return typeof s === 'string' ? JSON.parse(s) : s; } catch { return null; } };

module.exports = async (req, res) => {
  const out = (code, data) => {
    res.statusCode = code;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(JSON.stringify(data));
  };
  const db = database();
  if (!db) return out(503, { setup: true, error: 'Database komentar belum disambungkan di Vercel.' });
  const q = new URL(req.url, 'http://localhost').searchParams;

  try {
    if (q.get('action') === 'delete') {
      const key = process.env.COMMENTS_ADMIN_KEY;
      if (!key || !same(key, q.get('key') || '')) return out(403, { error: 'Tidak diizinkan.' });
      const [rows] = await redis(db, [['LRANGE', LIST, 0, -1]]);
      const row = rows.find(x => parse(x)?.id === q.get('id'));
      if (!row) return out(404, { error: 'Komentar tidak ditemukan.' });
      const [, total] = await redis(db, [['LREM', LIST, 1, row], ['LLEN', LIST]]);
      return out(200, { ok: true, total });
    }

    if (req.method === 'GET') {
      const limit = Math.max(1, Math.min(50, parseInt(q.get('limit') ?? 10, 10) || 1));
      const offset = Math.max(0, parseInt(q.get('offset') ?? 0, 10) || 0);
      const [total, rows] = await redis(db, [['LLEN', LIST], ['LRANGE', LIST, offset, offset + limit - 1]]);
      return out(200, { total, items: rows.map(parse).filter(Boolean) });
    }
    if (req.method !== 'POST') return out(405, { error: 'Metode tidak didukung.' });

    let body = null;
    try { body = parse(req.body); } catch { /* JSON rusak */ }
    if (!body || typeof body !== 'object') return out(400, { error: 'Isi komentar tidak terbaca.' });
    if (clean(body.website)) return out(200, { ok: true });   // honeypot: bot dianggap sukses, tidak disimpan

    const name = clean(body.name).replace(/\s+/g, ' '), msg = clean(body.message).replace(/\n{3,}/g, '\n\n');
    if (length(name) < 2 || length(name) > MAX_NAME) return out(400, { error: `Nama harus 2 sampai ${MAX_NAME} karakter.` });
    if (length(msg) < 3 || length(msg) > MAX_MSG) return out(400, { error: `Komentar harus 3 sampai ${MAX_MSG} karakter.` });
    if (/https?:\/\/|www\./i.test(name + ' ' + msg)) return out(400, { error: 'Komentar tidak boleh berisi link.' });

    // IP tidak disimpan apa adanya, hanya sidik acaknya selama masa jeda
    const ip = String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '0').split(',')[0].trim();
    const mark = crypto.createHmac('sha256', db.token).update(ip).digest('hex').slice(0, 24);
    const [free] = await redis(db, [['SET', `${LIST}:jeda:${mark}`, '1', 'EX', COOLDOWN, 'NX']]);
    if (!free) return out(429, { error: 'Tunggu sebentar sebelum mengirim komentar lagi.' });

    const item = { id: crypto.randomBytes(6).toString('hex'), name, msg, ts: Math.floor(Date.now() / 1000) };
    await redis(db, [['LPUSH', LIST, JSON.stringify(item)], ['LTRIM', LIST, 0, MAX_STORED - 1]]);
    return out(201, { ok: true });
  } catch (err) {
    console.error(err);
    return out(502, { error: 'Komentar belum bisa diproses. Coba lagi sebentar lagi.' });
  }
};
