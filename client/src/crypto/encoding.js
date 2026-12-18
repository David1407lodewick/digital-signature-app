import { CryptoInputError } from "./errors.js";

export function toBytes(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) {
    return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  }
  throw new TypeError("Data harus berupa ArrayBuffer atau Uint8Array.");
}

export function bytesToHex(data) {
  return Array.from(toBytes(data), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function hexToBytes(hex) {
  if (typeof hex !== "string" || hex.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(hex)) {
    throw new CryptoInputError("Format hex tidak valid.", "INVALID_FORMAT");
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function bytesToBase64(data) {
  let bin = "";
  for (const b of toBytes(data)) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function base64ToBytes(b64) {
  const clean = String(b64 ?? "").replace(/\s+/g, "");
  if (clean === "" || clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new CryptoInputError("Format Base64 tidak valid.", "INVALID_FORMAT");
  }
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToBase64Url(data) {
  return bytesToBase64(data).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function base64UrlToBytes(s) {
  if (typeof s !== "string" || !/^[A-Za-z0-9_-]+$/.test(s)) {
    throw new CryptoInputError("Format Base64URL tidak valid.", "INVALID_FORMAT");
  }
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  return base64ToBytes(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
}

export function derToPem(der, label) {
  const lines = bytesToBase64(der).match(/.{1,64}/g).join("\n");
  return `-----BEGIN ${label}-----\n${lines}\n-----END ${label}-----\n`;
}

export function pemToDer(pem, expectedLabel) {
  const m = String(pem ?? "")
    .trim()
    .match(/^-----BEGIN ([A-Z0-9 ]+)-----([\s\S]+?)-----END \1-----$/);
  if (!m) throw new CryptoInputError("Format PEM tidak valid.", "INVALID_FORMAT");
  if (expectedLabel && m[1] !== expectedLabel) {
    throw new CryptoInputError(
      `Label PEM harus "${expectedLabel}", ditemukan "${m[1]}".`,
      "INVALID_FORMAT"
    );
  }
  return base64ToBytes(m[2]);
}

// "ab12..." -> "AB:12:..."
export function formatFingerprint(hex) {
  return hex.toUpperCase().match(/.{2}/g).join(":");
}
