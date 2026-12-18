import { bytesToHex, hexToBytes, toBytes } from "./encoding.js";
import { CryptoInputError } from "./errors.js";
import { hashDocument } from "./hash.js";
import {
  SIGN_ALGORITHM,
  importPublicKey,
  fingerprintOfPublicKey,
  validateIdentity,
} from "./keys.js";

export const SIGNATURE_BYTES = 64; // IEEE P1363: r (32 byte) || s (32 byte)
const COMPONENT_BYTES = 32;

// Menandatangani byte dokumen. Web Crypto menghitung SHA-256 dari data secara internal
// lalu menjalankan ECDSA, sehingga digest yang ditandatangani identik dengan
// SHA-256(dokumen) yang ditampilkan. Nonce k dibuat aman oleh Web Crypto.
export async function signBytes(privateKey, data) {
  const bytes = toBytes(data);
  if (!privateKey || privateKey.type !== "private" || privateKey.algorithm?.name !== "ECDSA") {
    throw new CryptoInputError("Kunci privat belum dimuat atau bukan kunci ECDSA.", "MISSING_KEY");
  }
  if (bytes.length === 0) {
    throw new CryptoInputError("Dokumen kosong tidak dapat ditandatangani.", "EMPTY_INPUT");
  }
  const sig = new Uint8Array(await crypto.subtle.sign(SIGN_ALGORITHM, privateKey, bytes));
  if (sig.length !== SIGNATURE_BYTES) {
    throw new Error(`Panjang tanda tangan tidak terduga: ${sig.length} byte.`);
  }
  return sig;
}

// r || s (64 byte) -> { r, s } hex
export function splitSignature(sig) {
  const bytes = toBytes(sig);
  if (bytes.length !== SIGNATURE_BYTES) {
    throw new CryptoInputError(`Tanda tangan harus ${SIGNATURE_BYTES} byte (r || s).`, "INVALID_SIGNATURE");
  }
  return {
    r: bytesToHex(bytes.slice(0, COMPONENT_BYTES)),
    s: bytesToHex(bytes.slice(COMPONENT_BYTES)),
  };
}

// { r, s } hex -> r || s (64 byte), format yang diminta Web Crypto
export function joinSignature(rHex, sHex) {
  const ok = (h) => typeof h === "string" && /^[0-9a-fA-F]{64}$/.test(h);
  if (!ok(rHex) || !ok(sHex)) {
    throw new CryptoInputError("Komponen r dan s harus berupa hex 64 karakter (32 byte).", "INVALID_SIGNATURE");
  }
  const out = new Uint8Array(SIGNATURE_BYTES);
  out.set(hexToBytes(rHex), 0);
  out.set(hexToBytes(sHex), COMPONENT_BYTES);
  return out;
}

function cleanDocumentName(name) {
  const base = String(name ?? "").split(/[\\/]/).pop().trim();
  if (!base) throw new CryptoInputError("Nama dokumen kosong.", "EMPTY_INPUT");
  return base.slice(0, 255);
}

export function buildSignatureDocument({
  documentName, documentHash, signature, timestamp, identity, fingerprint, publicJwk,
}) {
  return {
    document_name: documentName,
    document_hash: documentHash,
    hash_algorithm: "SHA-256",
    signature_algorithm: "ECDSA",
    curve: "P-256",
    signature: { r: signature.r, s: signature.s },
    timestamp,
    signer_identity: {
      name: identity.name,
      email: identity.email,
      key_fingerprint: fingerprint,
    },
    public_key: { kty: publicJwk.kty, crv: publicJwk.crv, x: publicJwk.x, y: publicJwk.y },
  };
}

// Alur lengkap: hash -> sign -> susun JSON. `onStep` dipanggil di awal tiap tahap.
export async function signDocument({
  bytes, documentName, privateKey, publicJwk, identity, now = () => new Date(), onStep = () => {},
}) {
  const v = validateIdentity(identity);
  if (!v.ok) throw new CryptoInputError(Object.values(v.errors).join(" "), "INVALID_IDENTITY");
  const name = cleanDocumentName(documentName);
  const data = toBytes(bytes);

  onStep("hash");
  const hash = await hashDocument(data);

  onStep("sign");
  const sigBytes = await signBytes(privateKey, data);

  // Pemeriksaan internal: tanda tangan harus lolos dengan kunci publik yang akan diterbitkan.
  const publicKey = await importPublicKey(publicJwk);
  const selfOk = await crypto.subtle.verify(SIGN_ALGORITHM, publicKey, sigBytes, data);
  if (!selfOk) {
    throw new CryptoInputError(
      "Kunci privat tidak cocok dengan kunci publik yang akan dicantumkan.",
      "KEY_MISMATCH"
    );
  }

  onStep("build");
  const { r, s } = splitSignature(sigBytes);
  const fingerprint = await fingerprintOfPublicKey(publicKey);
  const timestamp = now().toISOString();
  const document = buildSignatureDocument({
    documentName: name,
    documentHash: hash.hex,
    signature: { r, s },
    timestamp,
    identity: v.identity,
    fingerprint,
    publicJwk,
  });

  return { document, hashHex: hash.hex, hashBase64: hash.base64, r, s, fingerprint, timestamp };
}
