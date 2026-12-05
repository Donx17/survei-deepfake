import { redis, getCfg, RESP } from "./_lib.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const cfg = await getCfg();
    const full = cfg.quota ? (await redis.hlen(RESP)) >= cfg.quota : false;
    return res.status(200).json({ open: cfg.open, full });
  } catch {
    return res.status(200).json({ open: true, full: false });
  }
}
