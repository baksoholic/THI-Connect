import crypto from "crypto";

// ============================================================================
// In-Memory Rate Limiter (Sliding Window per Key)
// ============================================================================
const rateLimitStore = new Map<string, number[]>();
const MAX_STORE_ENTRIES = 5000;

export function checkRateLimit(
  key: string,
  maxAttempts: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - windowMs;

  // Periodic cleanup to prevent unbounded memory growth
  if (rateLimitStore.size > MAX_STORE_ENTRIES) {
    for (const [k, timestamps] of Array.from(rateLimitStore.entries())) {
      const fresh = timestamps.filter((t) => t > windowStart);
      if (fresh.length === 0) rateLimitStore.delete(k);
      else rateLimitStore.set(k, fresh);
    }
  }

  const existing = rateLimitStore.get(key) || [];
  const validTimestamps = existing.filter((t) => t > windowStart);

  if (validTimestamps.length >= maxAttempts) {
    const oldest = validTimestamps[0] || now;
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    rateLimitStore.set(key, validTimestamps);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  validTimestamps.push(now);
  rateLimitStore.set(key, validTimestamps);
  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - validTimestamps.length),
    retryAfterSeconds: 0,
  };
}

export function getClientIp(
  reqHeaders?: Headers | Record<string, string | string[] | undefined>
): string {
  if (!reqHeaders) return "unknown";
  const readHeader = (name: string): string => {
    if (typeof (reqHeaders as Headers).get === "function") {
      return (reqHeaders as Headers).get(name) || "";
    }
    const rec = reqHeaders as Record<string, string | string[] | undefined>;
    const val = rec[name] ?? rec[name.toLowerCase()];
    return Array.isArray(val) ? val[0] || "" : val || "";
  };

  const cfIp = readHeader("cf-connecting-ip");
  if (cfIp) return cfIp.trim();
  const fwd = readHeader("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = readHeader("x-real-ip");
  if (realIp) return realIp.trim();
  return "unknown";
}

// ============================================================================
// Constant-Time String Comparison (Mencegah Timing Attack)
// ============================================================================
export function timingSafeEqualStr(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

// ============================================================================
// HTML Escaping (Mencegah HTML Injection / XSS di Email Template)
// ============================================================================
export function escapeHtml(input?: string | null): string {
  if (!input) return "";
  return String(input)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ============================================================================
// URL Sanitization & SSRF Protection
// ============================================================================
export function sanitizeExternalUrl(raw?: string | null): string | null {
  const trimmed = (raw || "").trim();
  if (!trimmed) return null;

  // Izinkan path lokal yang aman untuk upload API
  if (trimmed.startsWith("/api/uploads/") || trimmed.startsWith("/uploads/")) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isPrivateOrLocalHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    h === "localhost" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.endsWith(".local") ||
    h.endsWith(".internal")
  ) {
    return true;
  }

  // IPv4 private / loopback / link-local / metadata ranges
  const ipv4Match = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  // IPv6 ULA / link-local
  if (h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")) {
    return true;
  }

  return false;
}

export function validateSafeExternalHttpsUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl.trim());
  if (parsed.protocol !== "https:") {
    throw new Error("URL eksternal wajib menggunakan protokol HTTPS.");
  }
  if (isPrivateOrLocalHostname(parsed.hostname)) {
    throw new Error("Host lokal atau alamat IP privat tidak diizinkan.");
  }
  return parsed.toString();
}

// ============================================================================
// Encryption at Rest untuk Secret di SystemSetting (AES-256-GCM)
// ============================================================================
const ENC_PREFIX = "enc:v1:";

function getEncryptionKey(): Buffer | null {
  const rawSecret =
    process.env.SETTINGS_ENCRYPTION_KEY || process.env.NEXTAUTH_SECRET || "";
  if (!rawSecret || rawSecret === "thi-super-secret-key-change-in-production") {
    return null;
  }
  return crypto.createHash("sha256").update(rawSecret, "utf8").digest();
}

export function encryptSecretValue(plaintext: string): string {
  if (!plaintext) return plaintext;
  if (plaintext.startsWith(ENC_PREFIX)) return plaintext;
  const key = getEncryptionKey();
  if (!key) return plaintext;

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENC_PREFIX}${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecretValue(storedValue: string): string {
  if (!storedValue || !storedValue.startsWith(ENC_PREFIX)) {
    return storedValue;
  }
  const key = getEncryptionKey();
  if (!key) {
    console.error(
      "[SECURITY] Secret terenkripsi ditemukan, tetapi SETTINGS_ENCRYPTION_KEY / NEXTAUTH_SECRET belum diset atau masih memakai nilai default."
    );
    return storedValue;
  }

  try {
    const rest = storedValue.slice(ENC_PREFIX.length);
    const [ivHex, tagHex, dataHex] = rest.split(":");
    if (!ivHex || !tagHex || !dataHex) return storedValue;

    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    console.error(
      "[SECURITY] Gagal mendekripsi secret dari database. Pastikan SETTINGS_ENCRYPTION_KEY / NEXTAUTH_SECRET sama dengan saat secret disimpan."
    );
    // Jika kunci berbeda / format tidak cocok, kembalikan nilai asli tanpa crash
    return storedValue;
  }
}
