import { getState } from "./_lib.js";

export default async function handler(req, res) {
  // Di-cache singkat di CDN Vercel: mayoritas pengunjung tidak memicu cold start fungsi maupun Redis.
  // Kuota/penutupan tetap dicek ulang di server saat kirim jawaban.
  res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=60");
  try {
    const { cfg, count } = await getState();
    return res.status(200).json({ open: cfg.open, full: cfg.quota ? count >= cfg.quota : false });
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ open: true, full: false });
  }
}
