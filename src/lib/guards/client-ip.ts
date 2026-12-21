import crypto from "node:crypto";

const IPV4_RE =
  /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6_RE = /^[0-9a-fA-F:]{2,45}$/;

const DEV_ONLY_SALT = "spendlens-dev-only-insecure-salt";

function isValidIp(ip: string): boolean {
  return IPV4_RE.test(ip) || (ip.includes(":") && IPV6_RE.test(ip));
}

export function isRateLimitSaltConfigured(): boolean {
  return Boolean(process.env.RATE_LIMIT_SALT?.trim());
}

/**
 * Resolves the stable HMAC salt used for privacy-preserving rate-limit keys.
 * Returns null in production when `RATE_LIMIT_SALT` is missing so protected
 * write/paid operations fail closed instead of using a weak or random salt.
 */
export function getRateLimitSalt(): string | null {
  const configured = process.env.RATE_LIMIT_SALT?.trim();
  if (configured) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return DEV_ONLY_SALT;
}

export function hashIdentifier(value: string, salt: string): string {
  return crypto
    .createHmac("sha256", salt)
    .update(value)
    .digest("hex")
    .slice(0, 32);
}

/**
 * Extracts a trusted client IP address on Vercel via `x-vercel-forwarded-for`
 * (or `x-real-ip` outside Vercel). Returns null when missing or untrusted.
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
 * Produces a privacy-preserving HMAC-SHA256 client bucket key so raw IPs are
 * never stored in Redis or logs. Returns null in production if `RATE_LIMIT_SALT`
 * is missing (fail closed). Missing/invalid IPs map to a shared `anon` bucket.
 */
export function getClientBucketId(headers: Headers): string | null {
  const salt = getRateLimitSalt();
  if (!salt) {
    return null;
  }
  const ip = getTrustedClientIp(headers);
  if (!ip) {
    return "anon";
  }
  return `ip:${hashIdentifier(ip, salt)}`;
}

/**
 * Produces a keyed hash for an email recipient rate-limit bucket so raw email
 * addresses are never stored in Redis keys.
 */
export function getRecipientBucketId(normalizedEmail: string): string | null {
  const salt = getRateLimitSalt();
  if (!salt) {
    return null;
  }
  return `rcpt:${hashIdentifier(normalizedEmail.trim().toLowerCase(), salt)}`;
}
