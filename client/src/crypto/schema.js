import { CryptoInputError } from "./errors.js";
import { validatePublicJwk } from "./keys.js";

const object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const fail = (message) => { throw new CryptoInputError(message, "INVALID_SIGNATURE"); };

export function validateSignatureDocument(doc) {
  if (!object(doc)) fail("Berkas signature harus berupa objek JSON.");
  const required = ["document_name","document_hash","hash_algorithm","signature_algorithm","curve","signature","timestamp","signer_identity","public_key"];
  for (const key of required) if (!(key in doc)) fail(`Field wajib "${key}" tidak ditemukan.`);
  if (typeof doc.document_name !== "string" || !doc.document_name.trim() || doc.document_name.length > 255) fail("Nama dokumen tidak valid.");
  if (typeof doc.document_hash !== "string" || !/^[0-9a-f]{64}$/i.test(doc.document_hash)) fail("document_hash harus berupa SHA-256 hex 64 karakter.");
  if (doc.hash_algorithm !== "SHA-256" || doc.signature_algorithm !== "ECDSA" || doc.curve !== "P-256") fail("Algoritma atau kurva pada signature tidak didukung.");
  if (!object(doc.signature) || !/^[0-9a-f]{64}$/i.test(doc.signature.r ?? "") || !/^[0-9a-f]{64}$/i.test(doc.signature.s ?? "")) fail("Komponen signature r dan s harus masing-masing 64 karakter hex.");
  if (typeof doc.timestamp !== "string" || Number.isNaN(Date.parse(doc.timestamp))) fail("Timestamp tidak valid.");
  if (!object(doc.signer_identity) || typeof doc.signer_identity.name !== "string" || !doc.signer_identity.name.trim()) fail("Identitas penandatangan tidak valid.");
  if (doc.signer_identity.email !== undefined && typeof doc.signer_identity.email !== "string") fail("Email penandatangan tidak valid.");
  if (doc.signer_identity.key_fingerprint !== undefined && !/^[0-9a-f]{64}$/i.test(doc.signer_identity.key_fingerprint)) fail("Fingerprint identitas tidak valid.");
  try { validatePublicJwk(doc.public_key); } catch { fail("Public key tertanam pada signature tidak valid."); }
  return doc;
}

export function parseSignatureText(text) {
  let doc;
  try { doc = JSON.parse(text); } catch { fail("Berkas signature bukan JSON yang valid."); }
  return validateSignatureDocument(doc);
}
