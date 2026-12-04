// --- BLOCK 1: Node built-in cryptography for passwords & signed session tokens ---
import crypto from "crypto";

const SECRET = process.env.AUTH_SECRET || "dev-workflow-reverse-engineer-secret";


// --- BLOCK 2: Password hashing & verification with random salt ---
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password, storedHash) {
  const [salt, originalHash] = String(storedHash).split(":");
  if (!salt || !originalHash) return false;

  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(originalHash, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}


// --- BLOCK 3: Signed stateless session tokens (HMAC-SHA256) ---
export function createAuthToken(user) {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      name: user.name,
      email: user.email,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000
    })
  ).toString("base64url");

  const signature = crypto
    .createHmac("sha256", SECRET)
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

export function verifyAuthToken(token) {
  if (!token || !token.includes(".")) return null;
  const [payload, signature] = token.split(".");

  const expectedSig = crypto
    .createHmac("sha256", SECRET)
    .update(payload)
    .digest("base64url");

  if (signature.length !== expectedSig.length) return null;
  const isValid = crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSig)
  );
  if (!isValid) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}


// --- BLOCK 4: Optional auth middleware (falls back to "guest" workspace) ---
export function attachUser(req, res, next) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    const token = header.slice(7).trim();
    const user = verifyAuthToken(token);
    if (user) {
      req.user = user;
      return next();
    }
  }
  req.user = { id: "guest", name: "Guest Workspace", email: null };
  next();
}
