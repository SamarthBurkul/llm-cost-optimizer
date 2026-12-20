import crypto from "node:crypto";

const IPV4_RE =
  /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_RE = /^[0-9a-fA-F:]{2,45}$/;

function isValidIp(ip: string): boolean {
  return IPV4_RE.test(ip) || (ip.includes(":") && IPV6_RE.test(ip));
}

/**
 * Extracts a trusted client IP address on Vercel via `x-vercel-forwarded-for`
 * (or `x-real-ip` in single-proxy dev). Returns null when missing or untrusted.
 */
export function getTrustedClientIp(headers: Headers): string | null {
  const vercelForwarded = headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const first = vercelForwarded.split(",")[0]?.trim() ?? "";
    if (isValidIp(first)) {
      return first;
    }
  }

  // Only trust x-real-ip outside Vercel production when explicitly present.
  if (process.env.VERCEL !== "1") {
    const realIp = headers.get("x-real-ip")?.trim() ?? "";
    if (isValidIp(realIp)) {
      return realIp;
    }
  }

  return null;
}

/**
 * Produces a privacy-preserving hashed client bucket key so raw IPs are never
 * stored in Redis or logs. Missing/invalid IPs map to a shared anonymous bucket.
 */
export function getClientBucketId(headers: Headers): string {
  const ip = getTrustedClientIp(headers);
  if (!ip) {
    return "anon";
  }
  const secret = process.env.UPSTASH_REDIS_REST_TOKEN || "spendlens-local-salt";
  const hash = crypto
    .createHmac("sha256", secret)
    .update(ip)
    .digest("hex")
    .slice(0, 24);
  return `ip:${hash}`;
}
