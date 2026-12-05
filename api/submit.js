import { randomUUID } from "node:crypto";
import { redis, redisConfigured, instrument, getState, clientKey, hit, RESP } from "./_lib.js";

const bad = (res, msg, code = 400) => res.status(code).json({ error: msg });

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return bad(res, "Metode tidak diizinkan.", 405);
  let body = req.body;
  try { if (typeof body === "string") body = JSON.parse(body); } catch { return bad(res, "Format data tidak valid."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return bad(res, "Format data tidak valid.");
  if (body.hp) return res.status(200).json({ ok: true }); // jebakan bot

  const a = body.ans && typeof body.ans === "object" ? body.ans : {}, ins = instrument(), row = {};
  for (const d of ins.demografi) {
    const v = a[d.k];
    if (d.type === "num") {
      const n = Number(v);
      if (!Number.isInteger(n) || n < ins.usia[0] || n > ins.usia[1]) return bad(res, `Isian "${d.t}" tidak valid.`);
      row[d.k] = n;
    } else {
      if (typeof v !== "string" || !d.o.includes(v)) return bad(res, `Isian "${d.t}" tidak valid.`);
      row[d.k] = v;
    }
  }
  for (const b of ins.blok) for (let i = 1; i <= b.q.length; i++) {
    const id = b.k + i, v = Number(a[id]);
    if (!Number.isInteger(v) || v < 1 || v > 5) return bad(res, `Jawaban ${id} tidak valid.`);
    row[id] = v;
  }
  row.ts = Date.now();
  try {
    if (!redisConfigured()) return bad(res, "Penyimpanan belum dikonfigurasi.", 500);
    // batas longgar (60 kiriman / 10 menit / IP) agar aman untuk Wi-Fi kampus & CGNAT operator seluler
    if ((await hit("rl:sub:" + clientKey(req), 600)) > 60) return bad(res, "Terlalu banyak percobaan. Coba lagi beberapa menit lagi.", 429);
    const { cfg, count } = await getState();
    if (!cfg.open) return bad(res, "Survei sedang ditutup.", 403);
    if (cfg.quota && count >= cfg.quota) return bad(res, "Kuota responden sudah terpenuhi.", 403);
    await redis.hset(RESP, { [randomUUID()]: row });
    return res.status(201).json({ ok: true });
  } catch (e) {
    console.error(e);
    return bad(res, "Penyimpanan belum dikonfigurasi atau sedang gangguan.", 500);
  }
}
