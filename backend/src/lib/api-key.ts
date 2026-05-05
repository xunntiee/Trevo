import { createHash, randomBytes } from "node:crypto";

export function generateApiKey() {
  const raw = `trv_${randomBytes(24).toString("hex")}`;
  const keyPrefix = raw.slice(0, 12);
  return {
    rawKey: raw,
    keyPrefix,
  };
}

export function hashApiKey(rawKey: string) {
  return createHash("sha256").update(rawKey).digest("hex");
}

export function parseCsvList(value?: string | null) {
  if (!value) {
    return [] as string[];
  }
  return value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function normalizeIp(ip: string) {
  if (ip.startsWith("::ffff:")) {
    return ip.slice("::ffff:".length);
  }
  return ip;
}

