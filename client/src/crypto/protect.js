import { bytesToBase64, base64ToBytes } from "./encoding.js";
import { CryptoInputError } from "./errors.js";

// Perlindungan opsional file kunci privat: PBKDF2-SHA256 + AES-256-GCM.
// Salt dan IV dibuat dengan crypto.getRandomValues (CSPRNG), bukan Math.random().
export const ENCRYPTED_TYPE = "ecdsa-private-key-encrypted";
export const DEFAULT_ITERATIONS = 600000;
export const MIN_PASSPHRASE_LENGTH = 8;
const MIN_ITER = 100000;
const MAX_ITER = 5000000;

async function deriveAesKey(passphrase, salt, iterations) {
  const base = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptPrivateJwk(jwk, passphrase, { iterations = DEFAULT_ITERATIONS } = {}) {
  if (typeof passphrase !== "string" || passphrase.length < MIN_PASSPHRASE_LENGTH) {
    throw new CryptoInputError(
      `Passphrase minimal ${MIN_PASSPHRASE_LENGTH} karakter.`,
      "WEAK_PASSPHRASE"
    );
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, iterations);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(JSON.stringify(jwk))
  );
  return {
    type: ENCRYPTED_TYPE,
    version: 1,
    kdf: "PBKDF2-SHA256",
    iterations,
    cipher: "AES-256-GCM",
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(ciphertext)),
  };
}

export async function decryptPrivateJwk(env, passphrase) {
  const bad = () =>
    new CryptoInputError("File kunci terenkripsi rusak atau formatnya tidak dikenali.", "INVALID_FORMAT");
  if (!env || env.type !== ENCRYPTED_TYPE || env.version !== 1) throw bad();
  if (env.kdf !== "PBKDF2-SHA256" || env.cipher !== "AES-256-GCM") throw bad();
  if (!Number.isInteger(env.iterations) || env.iterations < MIN_ITER || env.iterations > MAX_ITER) throw bad();

  let salt, iv, ct;
  try {
    salt = base64ToBytes(env.salt);
    iv = base64ToBytes(env.iv);
    ct = base64ToBytes(env.ciphertext);
  } catch {
    throw bad();
  }
  if (salt.length !== 16 || iv.length !== 12 || ct.length < 17) throw bad();

  if (typeof passphrase !== "string" || passphrase.length === 0) {
    throw new CryptoInputError("File kunci ini dilindungi passphrase.", "NEEDS_PASSPHRASE");
  }
  try {
    const key = await deriveAesKey(passphrase, salt, env.iterations);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    return JSON.parse(new TextDecoder().decode(plain));
  } catch {
    throw new CryptoInputError("Passphrase salah atau file kunci rusak.", "WRONG_PASSPHRASE");
  }
}
