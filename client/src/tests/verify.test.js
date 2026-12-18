import { describe, it, expect, beforeAll } from "vitest";
import { createKeyMaterial, importPublicKey } from "../crypto/keys.js";
import { signDocument } from "../crypto/sign.js";
import { verifyDocument } from "../crypto/verify.js";
import { parseSignatureText, validateSignatureDocument } from "../crypto/schema.js";

const enc = (s) => new TextEncoder().encode(s);
let alice, bob, bytes, signed;

beforeAll(async () => {
  alice = await createKeyMaterial({ name: "Alice", email: "alice@example.com" });
  bob = await createKeyMaterial({ name: "Bob", email: "bob@example.com" });
  bytes = enc("Dokumen perjanjian asli");
  signed = await signDocument({
    bytes, documentName: "perjanjian.txt",
    privateKey: await (async () => {
      const j = alice.privateJwk;
      return crypto.subtle.importKey("jwk", j, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
    })(),
    publicJwk: alice.publicJwk,
    identity: alice.identity,
  });
});

describe("Validasi signature JSON", () => {
  it("menerima signature JSON yang sesuai spesifikasi", () => {
    expect(parseSignatureText(JSON.stringify(signed.document)).document_name).toBe("perjanjian.txt");
  });
  it("menolak JSON rusak, field wajib hilang, hash salah, algoritma salah, dan r/s salah", () => {
    expect(() => parseSignatureText("{")).toThrow(/JSON/);
    const missing = { ...signed.document }; delete missing.document_hash;
    expect(() => validateSignatureDocument(missing)).toThrow(/document_hash/);
    expect(() => validateSignatureDocument({ ...signed.document, document_hash: "abc" })).toThrow(/SHA-256/);
    expect(() => validateSignatureDocument({ ...signed.document, curve: "P-384" })).toThrow(/kurva/);
    expect(() => validateSignatureDocument({ ...signed.document, signature: { r: "00", s: "00" } })).toThrow(/r dan s/);
  });
  it("menolak private key yang tertanam sebagai public key", () => {
    expect(() => validateSignatureDocument({
      ...signed.document, public_key: alice.privateJwk,
    })).toThrow(/public key/i);
  });
});

describe("Verifikasi dokumen (TC1-TC3)", () => {
  it("TC1 normal: hash cocok, ECDSA valid, status VALID", async () => {
    const r = await verifyDocument({ bytes, signatureDocument: signed.document, publicJwk: alice.publicJwk });
    expect(r).toMatchObject({ status: "VALID", hashMatch: true, signatureValid: true, keyMatch: true });
  });
  it("TC2 dokumen diubah: hash tidak cocok, ECDSA tidak valid", async () => {
    const changed = enc("Dokumen perjanjian asli!");
    const r = await verifyDocument({ bytes: changed, signatureDocument: signed.document, publicJwk: alice.publicJwk });
    expect(r).toMatchObject({ status: "TIDAK VALID", hashMatch: false, signatureValid: false, keyMatch: true });
  });
  it("TC3 public key salah: hash cocok, ECDSA tidak valid", async () => {
    const r = await verifyDocument({ bytes, signatureDocument: signed.document, publicJwk: bob.publicJwk });
    expect(r).toMatchObject({ status: "TIDAK VALID", hashMatch: true, signatureValid: false, keyMatch: false });
  });
  it("tidak memakai public key tertanam secara otomatis", async () => {
    await expect(verifyDocument({ bytes, signatureDocument: signed.document })).rejects.toMatchObject({ code: "MISSING_KEY" });
  });
  it("menolak dokumen kosong", async () => {
    await expect(verifyDocument({ bytes: new Uint8Array(), signatureDocument: signed.document, publicJwk: alice.publicJwk })).rejects.toMatchObject({ code: "EMPTY_INPUT" });
  });
});
