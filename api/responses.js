import { redis, passwordOk } from "./_lib.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Metode tidak diizinkan." });
  if (!passwordOk(req.headers["x-admin-password"])) return res.status(401).json({ error: "Kata sandi salah." });
  try {
    const rows = await redis.lrange("responses", 0, -1);
    return res.status(200).json({ rows });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Gagal membaca data." });
  }
}
