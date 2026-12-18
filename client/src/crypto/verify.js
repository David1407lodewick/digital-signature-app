import { hashDocument } from "./hash.js";
import { joinSignature } from "./sign.js";
import { importPublicKey, fingerprintOfPublicKey } from "./keys.js";
import { validateSignatureDocument } from "./schema.js";
import { toBytes } from "./encoding.js";
import { CryptoInputError } from "./errors.js";
import { fingerprintFromJwk } from "./keys.js";

export async function verifyDocument({ bytes, signatureDocument, publicJwk, onStep = () => {} }) {
  const doc = validateSignatureDocument(signatureDocument);
  const data = toBytes(bytes);
  if (!data.length) throw new CryptoInputError("Dokumen kosong tidak dapat diverifikasi.", "EMPTY_INPUT");
  if (!publicJwk) throw new CryptoInputError("Pilih atau unggah kunci publik tepercaya terlebih dahulu.", "MISSING_KEY");

  onStep("hash");
  const hash = await hashDocument(data);
  const hashMatch = hash.hex.toLowerCase() === doc.document_hash.toLowerCase();

  onStep("key");
  const selectedFingerprint = await fingerprintFromJwk(publicJwk);
  const embeddedFingerprint = await fingerprintFromJwk(doc.public_key);
  const keyMatch = selectedFingerprint === embeddedFingerprint;

  onStep("verify");
  let signatureValid = false;
  try {
    const key = await importPublicKey(publicJwk);
    const sig = joinSignature(doc.signature.r, doc.signature.s);
    signatureValid = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, sig, data);
  } catch {
    signatureValid = false;
  }

  return {
    status: signatureValid ? "VALID" : "TIDAK VALID",
    hashMatch,
    signatureValid,
    keyMatch,
    calculatedHash: hash.hex,
    expectedHash: doc.document_hash,
    selectedFingerprint,
    embeddedFingerprint,
    signer: doc.signer_identity,
    documentName: doc.document_name,
  };
}
