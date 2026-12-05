import { Redis } from "@upstash/redis";
import { readFileSync } from "node:fs";
import { timingSafeEqual } from "node:crypto";

export const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN,
});

export const RESP = "resp"; // hash: id responden -> jawaban
export const CFG = "cfg";   // pengaturan survei

let cache;
export function instrument() {
  if (!cache) cache = JSON.parse(readFileSync(new URL("../public/instrument.json", import.meta.url), "utf8"));
  return cache;
}

export function passwordOk(input) {
  const real = process.env.ADMIN_PASSWORD || "";
  if (!real || typeof input !== "string") return false;
  const a = Buffer.from(input), b = Buffer.from(real);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function getCfg() {
  const c = (await redis.get(CFG)) || {};
  return { open: c.open !== false, quota: Math.max(0, parseInt(c.quota) || 0) };
}
