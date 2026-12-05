import { redis, instrument } from "./_lib.js";

const bad = (res, msg) => res.status(400).json({ error: msg });

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Metode tidak diizinkan." });
  let body = req.body;
  try { if (typeof body === "string") body = JSON.parse(body); } catch { return bad(res, "Format data tidak valid."); }
  body = body || {};
  if (body.hp) return res.status(200).json({ ok: true }); // jebakan bot: kolom tersembunyi terisi

  const a = body.ans || {}, ins = instrument(), row = {};
  for (const d of ins.demografi) {
    const v = a[d.k];
    if (d.type === "num") {
      const n = Number(v);
      if (!Number.isInteger(n) || n < ins.usia[0] || n > ins.usia[1]) return bad(res, `Isian "${d.t}" tidak valid.`);
      row[d.k] = n;
    } else {
      if (!d.o.includes(v)) return bad(res, `Isian "${d.t}" tidak valid.`);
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
    await redis.rpush("responses", row);
    return res.status(201).json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Penyimpanan belum dikonfigurasi atau sedang gangguan." });
  }
}
