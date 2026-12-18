import { bytesToHex, derToPem, pemToDer, base64UrlToBytes } from "./encoding.js";
import { CryptoInputError } from "./errors.js";
import { decryptPrivateJwk, ENCRYPTED_TYPE } from "./protect.js";

export const KEY_ALGORITHM = { name: "ECDSA", namedCurve: "P-256" };
export const SIGN_ALGORITHM = { name: "ECDSA", hash: "SHA-256" };
export const PUBLIC_KEY_BUNDLE_TYPE = "ecdsa-public-key";
const COORD_BYTES = 32;

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// ---------- Validasi JWK ----------

function checkB64Field(value, name) {
  let bytes;
  try {
    bytes = base64UrlToBytes(value);
  } catch {
    throw new CryptoInputError(`Komponen "${name}" pada kunci tidak valid.`, "INVALID_KEY");
  }
  if (bytes.length !== COORD_BYTES) {
    throw new CryptoInputError(`Komponen "${name}" harus ${COORD_BYTES} byte untuk P-256.`, "INVALID_KEY");
  }
}

function checkCommon(jwk) {
  if (!isObject(jwk)) {
    throw new CryptoInputError("Kunci harus berupa objek JWK (JSON).", "INVALID_FORMAT");
  }
  if (jwk.kty !== "EC") {
    throw new CryptoInputError("Jenis kunci harus EC (elliptic curve).", "INVALID_KEY");
  }
  if (jwk.crv !== "P-256") {
    throw new CryptoInputError(`Kurva harus P-256 (ditemukan: ${String(jwk.crv)}).`, "INVALID_KEY");
  }
  checkB64Field(jwk.x, "x");
  checkB64Field(jwk.y, "y");
}

export function validatePublicJwk(jwk) {
  if (isObject(jwk) && "d" in jwk) {
    throw new CryptoInputError(
      "Ini adalah kunci privat. Gunakan kunci publik di sini.",
      "IS_PRIVATE_KEY"
    );
  }
  checkCommon(jwk);
  return { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y };
}

export function validatePrivateJwk(jwk) {
  checkCommon(jwk);
  if (typeof jwk.d !== "string") {
    throw new CryptoInputError(
      "File ini tidak memuat kunci privat (komponen d tidak ada). Mungkin ini kunci publik.",
      "NOT_PRIVATE_KEY"
    );
  }
  checkB64Field(jwk.d, "d");
  return { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y, d: jwk.d };
}

export function publicJwkFromPrivate(privateJwk) {
  return { kty: "EC", crv: "P-256", x: privateJwk.x, y: privateJwk.y };
}

// ---------- Import ----------

export async function importPublicKey(jwk) {
  const clean = validatePublicJwk(jwk);
  try {
    return await crypto.subtle.importKey("jwk", clean, KEY_ALGORITHM, true, ["verify"]);
  } catch {
    throw new CryptoInputError("Titik kunci publik tidak valid pada kurva P-256.", "INVALID_KEY");
  }
}

// Kunci privat hasil import tidak extractable: hanya dapat dipakai untuk menandatangani.
export async function importPrivateKey(jwk) {
  const clean = validatePrivateJwk(jwk);
  try {
    return await crypto.subtle.importKey("jwk", clean, KEY_ALGORITHM, false, ["sign"]);
  } catch {
    throw new CryptoInputError("Kunci privat tidak valid untuk kurva P-256.", "INVALID_KEY");
  }
}

// ---------- Generate dan export ----------

export function generateKeyPair() {
  // extractable=true diperlukan agar pengguna dapat mengunduh kunci. Nonce ECDSA
  // dibuat internal oleh Web Crypto pada saat signing.
  return crypto.subtle.generateKey(KEY_ALGORITHM, true, ["sign", "verify"]);
}

export async function exportPublicJwk(publicKey) {
  const j = await crypto.subtle.exportKey("jwk", publicKey);
  return { kty: j.kty, crv: j.crv, x: j.x, y: j.y };
}

export async function exportPrivateJwk(privateKey) {
  const j = await crypto.subtle.exportKey("jwk", privateKey);
  return { kty: j.kty, crv: j.crv, x: j.x, y: j.y, d: j.d };
}

export async function exportPublicPem(publicKey) {
  return derToPem(new Uint8Array(await crypto.subtle.exportKey("spki", publicKey)), "PUBLIC KEY");
}

export async function exportPrivatePem(privateKey) {
  return derToPem(new Uint8Array(await crypto.subtle.exportKey("pkcs8", privateKey)), "PRIVATE KEY");
}

// Fingerprint = SHA-256 dari byte SPKI kunci publik (hex 64 karakter).
export async function fingerprintOfPublicKey(publicKey) {
  const spki = await crypto.subtle.exportKey("spki", publicKey);
  return bytesToHex(await crypto.subtle.digest("SHA-256", spki));
}

export async function fingerprintFromJwk(publicJwk) {
  return fingerprintOfPublicKey(await importPublicKey(publicJwk));
}

// ---------- Identitas ----------

export function validateIdentity({ name, email } = {}) {
  const errors = {};
  const n = (name ?? "").trim();
  const e = (email ?? "").trim();
  if (n.length < 2) errors.name = "Nama minimal 2 karakter.";
  else if (n.length > 100) errors.name = "Nama maksimal 100 karakter.";
  if (e && (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) {
    errors.email = "Format email tidak valid.";
  }
  return { ok: Object.keys(errors).length === 0, errors, identity: { name: n, email: e } };
}

function sanitizeIdentity(id) {
  if (!isObject(id)) return null;
  return {
    name: String(id.name ?? "").slice(0, 100),
    email: String(id.email ?? "").slice(0, 254),
  };
}

export function fileSlug(name) {
  return (
    String(name ?? "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "kunci"
  );
}

// ---------- Paket kunci ----------

export async function createKeyMaterial(identity) {
  const pair = await generateKeyPair();
  const [publicJwk, privateJwk, publicPem, privatePem, fingerprint] = await Promise.all([
    exportPublicJwk(pair.publicKey),
    exportPrivateJwk(pair.privateKey),
    exportPublicPem(pair.publicKey),
    exportPrivatePem(pair.privateKey),
    fingerprintOfPublicKey(pair.publicKey),
  ]);
  return {
    identity,
    createdAt: new Date().toISOString(),
    curve: "P-256",
    algorithm: "ECDSA",
    publicJwk,
    privateJwk,
    publicPem,
    privatePem,
    fingerprint,
  };
}

// Berkas publik yang memuat identitas. Hanya berisi data publik.
export function buildPublicBundle({ identity, publicJwk, publicPem, fingerprint, createdAt }) {
  return {
    type: PUBLIC_KEY_BUNDLE_TYPE,
    version: 1,
    identity: { name: identity.name, email: identity.email },
    algorithm: "ECDSA",
    curve: "P-256",
    fingerprint,
    created_at: createdAt,
    jwk: publicJwk,
    pem: publicPem,
  };
}

// ---------- Parsing berkas kunci ----------

const looksLikePem = (raw) => raw.startsWith("-----BEGIN");

export async function parsePublicKeyText(text) {
  const raw = typeof text === "string" ? text.trim() : "";
  if (!raw) throw new CryptoInputError("Kunci publik kosong.", "EMPTY_INPUT");

  if (looksLikePem(raw)) {
    if (/^-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(raw)) {
      throw new CryptoInputError("Ini adalah kunci privat. Gunakan kunci publik di sini.", "IS_PRIVATE_KEY");
    }
    const der = pemToDer(raw, "PUBLIC KEY");
    let key;
    try {
      key = await crypto.subtle.importKey("spki", der, KEY_ALGORITHM, true, ["verify"]);
    } catch {
      throw new CryptoInputError("PEM bukan kunci publik ECDSA P-256 yang valid.", "INVALID_KEY");
    }
    return { jwk: await exportPublicJwk(key), identity: null, source: "pem" };
  }

  let obj;
  try {
    obj = JSON.parse(raw);
  } catch {
    throw new CryptoInputError("Kunci publik harus berupa JWK (JSON) atau PEM.", "INVALID_FORMAT");
  }

  if (isObject(obj) && obj.type === PUBLIC_KEY_BUNDLE_TYPE) {
    const jwk = validatePublicJwk(obj.jwk);
    const fp = await fingerprintFromJwk(jwk);
    if (obj.fingerprint !== undefined && obj.fingerprint !== fp) {
      throw new CryptoInputError(
        "Fingerprint pada berkas tidak sesuai dengan kunci di dalamnya. Berkas mungkin dimodifikasi.",
        "INVALID_KEY"
      );
    }
    return { jwk, identity: sanitizeIdentity(obj.identity), source: "bundle" };
  }

  const jwk = validatePublicJwk(obj);
  await importPublicKey(jwk); // memastikan titik berada pada kurva
  return { jwk, identity: null, source: "jwk" };
}

export async function parsePrivateKeyText(text, passphrase) {
  const raw = typeof text === "string" ? text.trim() : "";
  if (!raw) throw new CryptoInputError("Kunci privat kosong.", "EMPTY_INPUT");

  if (looksLikePem(raw)) {
    if (/^-----BEGIN PUBLIC KEY-----/.test(raw)) {
      throw new CryptoInputError("Ini adalah kunci publik, bukan kunci privat.", "NOT_PRIVATE_KEY");
    }
    const der = pemToDer(raw, "PRIVATE KEY"); // PKCS#8
    let key;
    try {
      key = await crypto.subtle.importKey("pkcs8", der, KEY_ALGORITHM, true, ["sign"]);
    } catch {
      throw new CryptoInputError("PEM bukan kunci privat ECDSA P-256 (PKCS#8) yang valid.", "INVALID_KEY");
    }
    return validatePrivateJwk(await crypto.subtle.exportKey("jwk", key));
  }

  let obj;
  try {
    obj = JSON.parse(raw);
  } catch {
    throw new CryptoInputError("Kunci privat harus berupa JWK (JSON) atau PEM.", "INVALID_FORMAT");
  }
  if (isObject(obj) && obj.type === ENCRYPTED_TYPE) {
    return validatePrivateJwk(await decryptPrivateJwk(obj, passphrase));
  }
  if (isObject(obj) && obj.type === PUBLIC_KEY_BUNDLE_TYPE) {
    throw new CryptoInputError("Ini adalah berkas kunci publik, bukan kunci privat.", "NOT_PRIVATE_KEY");
  }
  return validatePrivateJwk(obj);
}

async function assertKeyPairConsistent(privateKey, publicKey) {
  const msg = new TextEncoder().encode("key-consistency-check");
  const sig = await crypto.subtle.sign(SIGN_ALGORITHM, privateKey, msg);
  const ok = await crypto.subtle.verify(SIGN_ALGORITHM, publicKey, sig, msg);
  if (!ok) {
    throw new CryptoInputError(
      "Komponen kunci privat dan publik pada berkas tidak cocok. Berkas mungkin rusak atau dimodifikasi.",
      "KEY_MISMATCH"
    );
  }
}

// Memuat kunci privat dari teks berkas (JWK, PEM, atau terenkripsi).
export async function loadPrivateKey(text, passphrase) {
  const jwk = await parsePrivateKeyText(text, passphrase);
  const privateKey = await importPrivateKey(jwk);
  const publicJwk = publicJwkFromPrivate(jwk);
  const publicKey = await importPublicKey(publicJwk);
  await assertKeyPairConsistent(privateKey, publicKey);
  return {
    privateKey,
    publicKey,
    publicJwk,
    fingerprint: await fingerprintOfPublicKey(publicKey),
  };
}

export async function publicJwkToPem(publicJwk) {
  return exportPublicPem(await importPublicKey(publicJwk));
}
