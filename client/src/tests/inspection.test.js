import { beforeAll, describe, expect, it } from "vitest";
import { webcrypto } from "node:crypto";
import { createKeyMaterial, importPrivateKey } from "../crypto/keys.js";
import { signDocument } from "../crypto/sign.js";
import { containsPrivateKeyMaterial, inspectSignatureDocument } from "../crypto/inspection.js";

beforeAll(() => {
  if (!globalThis.crypto?.subtle) globalThis.crypto = webcrypto;
});

async function makeSignatureDocument() {
  const identity = { name: "Alice", email: "alice@example.com" };
  const material = await createKeyMaterial(identity);
  const privateKey = await importPrivateKey(material.privateJwk);
  const signed = await signDocument({
    bytes: new Uint8Array([1, 2, 3, 4]),
    documentName: "contoh.pdf",
    privateKey,
    publicJwk: material.publicJwk,
    identity,
    now: () => new Date("2026-12-18T10:00:00.000Z"),
  });
  return signed.document;
}

describe("Inspection Panel", () => {
  it("membuat laporan metadata tanpa mengekspos private key", async () => {
    const doc = await makeSignatureDocument();
    const report = await inspectSignatureDocument(doc);
    expect(report.documentName).toBe("contoh.pdf");
    expect(report.hashAlgorithm).toBe("SHA-256");
    expect(report.signatureAlgorithm).toBe("ECDSA");
    expect(report.curve).toBe("P-256");
    expect(report.fingerprintMatch).toBe(true);
    expect(report.privateKeyIncluded).toBe(false);
    expect(report.timestampSigned).toBe(false);
    expect(report).not.toHaveProperty("privateJwk");
    expect(report).not.toHaveProperty("privateKey");
  });

  it("mendeteksi komponen d pada JWK", () => {
    expect(containsPrivateKeyMaterial({ public_key: { kty: "EC", crv: "P-256", d: "secret" } })).toBe(true);
  });

  it("mendeteksi field private key di tingkat atas", () => {
    expect(containsPrivateKeyMaterial({ private_key: { d: "secret" } })).toBe(true);
  });

  it("mendeteksi PEM private key", () => {
    expect(containsPrivateKeyMaterial({ note: "-----BEGIN PRIVATE KEY-----" })).toBe(true);
  });

  it("menolak signature JSON yang mengandung materi private key", async () => {
    const doc = await makeSignatureDocument();
    doc.private_key = { kty: "EC", d: "secret" };
    await expect(inspectSignatureDocument(doc)).rejects.toMatchObject({ code: "PRIVATE_KEY_DETECTED" });
  });
});
