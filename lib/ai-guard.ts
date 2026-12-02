// Abuse protection for the paid Signal AI endpoint.
// State is in-memory: it resets on restart, which is acceptable for a single
// self-hosted instance and keeps the worst-case daily spend bounded.

const PER_IP_PER_MINUTE = Number(process.env.AI_LIMIT_PER_MINUTE ?? 5);
const PER_IP_PER_DAY = Number(process.env.AI_LIMIT_PER_IP_DAY ?? 60);
const GLOBAL_PER_DAY = Number(process.env.AI_LIMIT_GLOBAL_DAY ?? 500);

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

type Bucket = { minuteStart: number; minuteCount: number; dayStart: number; dayCount: number };

const buckets = new Map<string, Bucket>();
let globalDayStart = 0;
let globalDayCount = 0;

export function clientIp(request: Request) {
  const headers = request.headers;
  return (
    headers.get("cf-connecting-ip") ||
    headers.get("x-real-ip") ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}

/** Only accept calls made by AlphaSwipe's own pages (blocks casual curl/scripts and other sites). */
export function isSameOrigin(request: Request) {
  const host = request.headers.get("host");
  if (!host) return false;
  const source = request.headers.get("origin") || request.headers.get("referer");
  if (!source) return false;
  try {
    return new URL(source).host === host;
  } catch {
    return false;
  }
}

/** Returns null when allowed, or a human-readable reason when the call must be rejected. */
export function consumeAiQuota(ip: string, now = Date.now()): string | null {
  if (now - globalDayStart >= DAY_MS) {
    globalDayStart = now;
    globalDayCount = 0;
  }
  if (globalDayCount >= GLOBAL_PER_DAY) {
    return "Signal AI has reached today's usage limit. Please try again tomorrow.";
  }

  let bucket = buckets.get(ip);
  if (!bucket) {
    bucket = { minuteStart: now, minuteCount: 0, dayStart: now, dayCount: 0 };
    buckets.set(ip, bucket);
  }
  if (now - bucket.minuteStart >= MINUTE_MS) {
    bucket.minuteStart = now;
    bucket.minuteCount = 0;
  }
  if (now - bucket.dayStart >= DAY_MS) {
    bucket.dayStart = now;
    bucket.dayCount = 0;
  }
  if (bucket.dayCount >= PER_IP_PER_DAY) {
    return "You have reached today's Signal AI limit. Please try again tomorrow.";
  }
  if (bucket.minuteCount >= PER_IP_PER_MINUTE) {
    return "Too many Signal AI requests. Please wait a minute and try again.";
  }

  bucket.minuteCount += 1;
  bucket.dayCount += 1;
  globalDayCount += 1;

  if (buckets.size > 10_000) {
    for (const [key, value] of buckets) {
      if (now - value.dayStart >= DAY_MS) buckets.delete(key);
    }
  }
  return null;
}
