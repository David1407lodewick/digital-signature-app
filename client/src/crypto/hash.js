import { bytesToHex, bytesToBase64, toBytes } from "./encoding.js";
import { CryptoInputError } from "./errors.js";

// SHA-256 murni (boleh untuk data kosong; vektor uji standar).
export async function sha256(data) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", toBytes(data)));
}

export async function sha256Hex(data) {
  return bytesToHex(await sha256(data));
}

export async function sha256Base64(data) {
  return bytesToBase64(await sha256(data));
}

// Hash dokumen dari byte aslinya. Dokumen kosong ditolak oleh aplikasi.
export async function hashDocument(data) {
  const bytes = toBytes(data);
  if (bytes.length === 0) {
    throw new CryptoInputError("Dokumen kosong tidak dapat di-hash atau ditandatangani.", "EMPTY_INPUT");
  }
  const digest = await sha256(bytes);
  return { digest, hex: bytesToHex(digest), base64: bytesToBase64(digest), size: bytes.length };
}

// Jumlah bit yang berbeda antara dua digest hex (untuk menunjukkan avalanche effect).
export function hammingDistanceBits(hexA, hexB) {
  if (hexA.length !== hexB.length) throw new Error("Panjang hash harus sama.");
  let bits = 0;
  for (let i = 0; i < hexA.length; i++) {
    let x = parseInt(hexA[i], 16) ^ parseInt(hexB[i], 16);
    while (x) {
      bits += x & 1;
      x >>= 1;
    }
  }
  return bits;
}
