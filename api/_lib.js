import { Redis } from "@upstash/redis";
import { readFileSync } from "node:fs";
import { createHash, timingSafeEqual } from "node:crypto";
import { join } from "node:path";

// Cari variabel koneksi: nama standar dulu, lalu nama dengan awalan kustom dari Vercel (mis. STORAGE_KV_REST_API_URL)
const find = re => { const k = Object.keys(process.env).find(k => re.test(k) && process.env[k]); return k ? process.env[k] : undefined; };
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || find(/(REDIS_REST_URL|KV_REST_API_URL)$/);
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || find(/(REDIS_REST_TOKEN|KV_REST_API_TOKEN)$/);
export const redisConfigured = () => !!(URL_ && TOKEN);

// retry dibatasi agar saat Redis bermasalah halaman tidak menunggu belasan detik
export const redis = new Redis({
  url: URL_ || "https://belum-dikonfigurasi.invalid",
  token: TOKEN || "belum-dikonfigurasi",
  retry: { retries: 1, backoff: () => 150 },
});

export const RESP = "resp"; // hash: id responden -> jawaban
export const CFG = "cfg";   // pengaturan survei

let cache;
export function instrument() {
  if (cache) return cache;
  let txt;
  try { txt = readFileSync(new URL("../public/instrument.json", import.meta.url), "utf8"); }
  catch { txt = readFileSync(join(process.cwd(), "public", "instrument.json"), "utf8"); }
  return (cache = JSON.parse(txt));
}

const sha = s => createHash("sha256").update(String(s)).digest();
export function passwordOk(input) {
  const real = process.env.ADMIN_PASSWORD || "";
  if (!real || typeof input !== "string") return false;
  return timingSafeEqual(sha(input), sha(real)); // hash dulu: panjang sama, tidak bocor lewat waktu
}

const normCfg = c => ({ open: !c || c.open !== false, quota: Math.max(0, parseInt(c && c.quota) || 0) });

export async function getCfg() {
  return normCfg(await redis.get(CFG));
}

// pengaturan + jumlah responden dalam SATU round-trip ke Redis
export async function getState() {
  const [c, count] = await redis.pipeline().get(CFG).hlen(RESP).exec();
  return { cfg: normCfg(c), count: Number(count) || 0 };
}

// kunci pembatas laju: IP di-hash (tidak disimpan mentah) dan kunci kedaluwarsa otomatis
export function clientKey(req) {
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.socket?.remoteAddress || "x";
  return createHash("sha256").update("rl:" + ip).digest("hex").slice(0, 24);
}
export async function hit(key, windowSec) {
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, windowSec);
  return n;
}
