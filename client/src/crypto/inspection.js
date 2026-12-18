import { CryptoInputError } from "./errors.js";
import { fingerprintFromJwk } from "./keys.js";
import { validateSignatureDocument } from "./schema.js";

/**
 * Detect private-key material before an inspection report is created.
 * Signature documents are expected to contain public metadata only.
 */
export function containsPrivateKeyMaterial(value) {
  const seen = new Set();
  function visit(node) {
    if (typeof node === "string") {
      return /-----BEGIN (?:EC |RSA |DSA )?PRIVATE KEY-----/i.test(node);
    }
    if (!node || typeof node !== "object") return false;
    if (seen.has(node)) return false;
    seen.add(node);
    if (Array.isArray(node)) return node.some(visit);
    for (const [key, child] of Object.entries(node)) {
      const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (normalized === "d" || normalized.includes("privatekey") || normalized.includes("privatejwk") || normalized.includes("privatepem")) {
        return true;
      }
      if (visit(child)) return true;
    }
    return false;
  }
  return visit(value);
}

/** Build a safe, display-ready report; never returns private key material. */
export async function inspectSignatureDocument(document) {
  if (containsPrivateKeyMaterial(document)) {
    throw new CryptoInputError(
      "Berkas signature mengandung field atau materi kunci privat. Inspeksi dihentikan demi keamanan.",
      "PRIVATE_KEY_DETECTED"
    );
  }

  const doc = validateSignatureDocument(document);
  const calculatedFingerprint = await fingerprintFromJwk(doc.public_key);
  const declaredFingerprint = doc.signer_identity.key_fingerprint?.toLowerCase() ?? null;

  return {
    documentName: doc.document_name,
    documentHash: doc.document_hash.toLowerCase(),
    hashAlgorithm: doc.hash_algorithm,
    signatureAlgorithm: doc.signature_algorithm,
    curve: doc.curve,
    signature: { r: doc.signature.r.toLowerCase(), s: doc.signature.s.toLowerCase() },
    timestamp: doc.timestamp,
    signer: {
      name: doc.signer_identity.name,
      email: doc.signer_identity.email ?? "",
    },
    publicKey: {
      kty: doc.public_key.kty,
      crv: doc.public_key.crv,
      x: doc.public_key.x,
      y: doc.public_key.y,
    },
    calculatedFingerprint,
    declaredFingerprint,
    fingerprintMatch: declaredFingerprint === null ? null : calculatedFingerprint === declaredFingerprint,
    privateKeyIncluded: false,
    timestampSigned: false,
  };
}
