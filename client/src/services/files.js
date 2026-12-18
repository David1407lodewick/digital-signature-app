import { CryptoInputError } from "../crypto/errors.js";

export const MAX_KEY_FILE_BYTES = 64 * 1024;

export async function readTextFile(file, maxBytes = MAX_KEY_FILE_BYTES) {
  if (!file) throw new CryptoInputError("Belum ada berkas yang dipilih.", "EMPTY_INPUT");
  if (file.size === 0) throw new CryptoInputError("Berkas kosong.", "EMPTY_INPUT");
  if (file.size > maxBytes) {
    throw new CryptoInputError(
      `Berkas terlalu besar (maksimal ${Math.round(maxBytes / 1024)} KB untuk berkas kunci).`,
      "FILE_TOO_LARGE"
    );
  }
  return file.text();
}

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;
export const ALLOWED_DOCUMENT_EXTENSIONS = ["pdf", "docx", "txt", "png", "jpg", "jpeg", "gif", "webp", "bmp"];
export const ALLOWED_DOCUMENT_ACCEPT = ALLOWED_DOCUMENT_EXTENSIONS.map((e) => `.${e}`).join(",");

export function getExtension(name) {
  const n = String(name ?? "");
  const i = n.lastIndexOf(".");
  return i > 0 ? n.slice(i + 1).toLowerCase() : "";
}

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function validateDocumentFile(file) {
  if (!file) throw new CryptoInputError("Belum ada dokumen yang dipilih.", "EMPTY_INPUT");
  const ext = getExtension(file.name);
  if (!ALLOWED_DOCUMENT_EXTENSIONS.includes(ext)) {
    throw new CryptoInputError(
      `Format ${ext ? "." + ext : "berkas ini"} tidak didukung. Gunakan: PDF, DOCX, TXT, atau gambar (PNG, JPG, GIF, WEBP, BMP).`,
      "UNSUPPORTED_FILE"
    );
  }
  if (file.size === 0) throw new CryptoInputError("Dokumen kosong.", "EMPTY_INPUT");
  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new CryptoInputError(
      `Dokumen terlalu besar (${formatBytes(file.size)}). Maksimal ${formatBytes(MAX_DOCUMENT_BYTES)}.`,
      "FILE_TOO_LARGE"
    );
  }
}

// Membaca byte asli dokumen tanpa mengubahnya.
export async function readDocument(file) {
  validateDocumentFile(file);
  const bytes = new Uint8Array(await file.arrayBuffer());
  return { name: file.name, size: bytes.length, type: file.type || "-", bytes };
}
