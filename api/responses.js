import { redis, redisConfigured, passwordOk, getCfg, clientKey, hit, RESP, CFG } from "./_lib.js";

const MAX_TRIES = 10, WINDOW = 900; // 10 salah sandi / 15 menit / IP

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (!redisConfigured()) return res.status(500).json({ error: "Variabel koneksi Upstash Redis belum terbaca (UPSTASH_REDIS_REST_URL / KV_REST_API_URL). Hubungkan database ke proyek, lalu Redeploy." });
    // Pembatas tebakan sandi. Dicek SEBELUM hasil sandi dipakai, jadi IP yang terblokir
    // tidak bisa memastikan tebakan benar sekalipun sandinya tepat.
    const key = "rl:adm:" + clientKey(req);
    const ok = passwordOk(req.headers["x-admin-password"]);
    if ((Number(await redis.get(key)) || 0) >= MAX_TRIES) return res.status(429).json({ error: "Terlalu banyak percobaan. Coba lagi 15 menit lagi." });
    if (!ok) { await hit(key, WINDOW); return res.status(401).json({ error: "Kata sandi salah." }); }

    if (req.method === "GET") {
      const all = (await redis.hgetall(RESP)) || {};
      const rows = Object.entries(all).map(([id, r]) => ({ id, ...r })).sort((a, b) => (b.ts || 0) - (a.ts || 0));
      return res.status(200).json({ rows, cfg: await getCfg() });
    }
    if (req.method === "POST") {
      let b = req.body;
      if (typeof b === "string") b = JSON.parse(b);
      b = b || {};
      if (b.action === "delete") {
        const ids = (Array.isArray(b.ids) ? b.ids : []).filter(x => typeof x === "string").slice(0, 1000);
        if (!ids.length) return res.status(400).json({ error: "Tidak ada data yang dipilih." });
        await redis.hdel(RESP, ...ids);
        return res.status(200).json({ ok: true, dihapus: ids.length });
      }
      if (b.action === "deleteAll") { await redis.del(RESP); return res.status(200).json({ ok: true }); }
      if (b.action === "config") {
        const cfg = { open: !!b.open, quota: Math.min(1e6, Math.max(0, parseInt(b.quota) || 0)) };
        await redis.set(CFG, cfg);
        return res.status(200).json({ ok: true, cfg });
      }
      return res.status(400).json({ error: "Aksi tidak dikenal." });
    }
    return res.status(405).json({ error: "Metode tidak diizinkan." });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Gagal terhubung ke Redis. Pastikan database Upstash aktif dan terhubung ke proyek ini, lalu Redeploy." });
  }
}
