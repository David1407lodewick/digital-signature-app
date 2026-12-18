import { describe, it, expect, beforeAll } from "vitest";
import { createVerify, createHash } from "node:crypto";
import { createKeyMaterial, loadPrivateKey, importPublicKey, SIGN_ALGORITHM } from "../crypto/keys.js";
import { signBytes, splitSignature, joinSignature, signDocument } from "../crypto/sign.js";

const enc = (s) => new TextEncoder().encode(s);
let A, B, keyA, keyB;

beforeAll(async () => {
  A = await createKeyMaterial({ name: "Alice", email: "alice@example.com" });
  B = await createKeyMaterial({ name: "Bob", email: "" });
  keyA = await loadPrivateKey(JSON.stringify(A.privateJwk));
  keyB = await loadPrivateKey(JSON.stringify(B.privateJwk));
});

// Verifikasi independen dengan node:crypto (OpenSSL), format IEEE P1363.
function nodeVerify(publicPem, bytes, sig64) {
  const v = createVerify("SHA256");
  v.update(Buffer.from(bytes));
  return v.verify({ key: publicPem, dsaEncoding: "ieee-p1363" }, Buffer.from(sig64));
}

describe("ECDSA signing", () => {
  it("menghasilkan 64 byte (r||s) yang valid menurut Web Crypto dan node:crypto", async () => {
    const data = enc("Isi dokumen penting");
    const sig = await signBytes(keyA.privateKey, data);
    expect(sig.length).toBe(64);
    expect(await crypto.subtle.verify(SIGN_ALGORITHM, await importPublicKey(A.publicJwk), sig, data)).toBe(true);
    expect(nodeVerify(A.publicPem, data, sig)).toBe(true);
  });
  it("tanda tangan tidak valid untuk dokumen yang diubah satu karakter", async () => {
    const sig = await signBytes(keyA.privateKey, enc("Isi dokumen penting"));
    expect(nodeVerify(A.publicPem, enc("Isi dokumen Penting"), sig)).toBe(false);
  });
  it("tanda tangan tidak valid dengan kunci publik lain", async () => {
    const data = enc("Isi dokumen penting");
    const sig = await signBytes(keyA.privateKey, data);
    expect(nodeVerify(B.publicPem, data, sig)).toBe(false);
  });
  it("nonce acak: dua tanda tangan atas pesan sama berbeda, keduanya valid", async () => {
    const data = enc("pesan sama");
    const s1 = await signBytes(keyA.privateKey, data);
    const s2 = await signBytes(keyA.privateKey, data);
    expect(Buffer.from(s1).equals(Buffer.from(s2))).toBe(false);
    expect(nodeVerify(A.publicPem, data, s1)).toBe(true);
    expect(nodeVerify(A.publicPem, data, s2)).toBe(true);
  });
  it("menolak data kosong, kunci hilang, dan kunci publik sebagai kunci penanda tangan", async () => {
    await expect(signBytes(keyA.privateKey, new Uint8Array(0))).rejects.toMatchObject({ code: "EMPTY_INPUT" });
    await expect(signBytes(null, enc("x"))).rejects.toMatchObject({ code: "MISSING_KEY" });
    await expect(signBytes(keyA.publicKey, enc("x"))).rejects.toMatchObject({ code: "MISSING_KEY" });
  });
});

describe("Format signature r/s", () => {
  it("split lalu join mengembalikan 64 byte yang sama", async () => {
    const sig = await signBytes(keyA.privateKey, enc("abc"));
    const { r, s } = splitSignature(sig);
    expect(r).toMatch(/^[0-9a-f]{64}$/);
    expect(s).toMatch(/^[0-9a-f]{64}$/);
    expect(Buffer.from(joinSignature(r, s)).equals(Buffer.from(sig))).toBe(true);
  });
  it("menolak panjang atau karakter yang salah", () => {
    expect(() => splitSignature(new Uint8Array(63))).toThrow(/64 byte/);
    expect(() => joinSignature("ab", "cd")).toThrow(/64 karakter/);
    expect(() => joinSignature("z".repeat(64), "0".repeat(64))).toThrow();
    expect(() => joinSignature(undefined, undefined)).toThrow();
  });
});

describe("signDocument (alur lengkap)", () => {
  const bytes = enc("Perjanjian kerja sama\nPasal 1: ...");
  const fixed = () => new Date("2026-12-18T10:00:00.000Z");

  it("menghasilkan JSON lengkap sesuai spesifikasi", async () => {
    const steps = [];
    const res = await signDocument({
      bytes, documentName: "kontrak.txt", privateKey: keyA.privateKey, publicJwk: keyA.publicJwk,
      identity: { name: "Alice", email: "alice@example.com" }, now: fixed, onStep: (s) => steps.push(s),
    });
    const d = res.document;
    expect(steps).toEqual(["hash", "sign", "build"]);
    expect(Object.keys(d).sort()).toEqual(
      ["curve", "document_hash", "document_name", "hash_algorithm", "public_key", "signature",
       "signature_algorithm", "signer_identity", "timestamp"].sort()
    );
    expect(d.document_name).toBe("kontrak.txt");
    expect(d.hash_algorithm).toBe("SHA-256");
    expect(d.signature_algorithm).toBe("ECDSA");
    expect(d.curve).toBe("P-256");
    expect(d.timestamp).toBe("2026-12-18T10:00:00.000Z");
    expect(d.document_hash).toBe(createHash("sha256").update(bytes).digest("hex"));
    expect(d.signer_identity).toEqual({ name: "Alice", email: "alice@example.com", key_fingerprint: A.fingerprint });
    expect(d.public_key).toEqual(A.publicJwk);
  });
  it("signature di JSON lolos verifikasi independen atas byte dokumen", async () => {
    const { document: d } = await signDocument({
      bytes, documentName: "kontrak.txt", privateKey: keyA.privateKey, publicJwk: keyA.publicJwk,
      identity: { name: "Alice", email: "" },
    });
    expect(nodeVerify(A.publicPem, bytes, joinSignature(d.signature.r, d.signature.s))).toBe(true);
  });
  it("JSON tidak memuat kunci privat", async () => {
    const { document: d } = await signDocument({
      bytes, documentName: "kontrak.txt", privateKey: keyA.privateKey, publicJwk: keyA.publicJwk,
      identity: { name: "Alice", email: "" },
    });
    const text = JSON.stringify(d);
    expect(text).not.toContain(A.privateJwk.d);
    expect(text).not.toContain('"d"');
  });
  it("nama dokumen dibersihkan dari path", async () => {
    const { document: d } = await signDocument({
      bytes, documentName: "C:\\Users\\a\\..\\kontrak.txt", privateKey: keyA.privateKey, publicJwk: keyA.publicJwk,
      identity: { name: "Alice", email: "" },
    });
    expect(d.document_name).toBe("kontrak.txt");
  });
  it("menolak identitas tidak valid, dokumen kosong, dan kunci publik yang tidak cocok", async () => {
    const base = { bytes, documentName: "k.txt", privateKey: keyA.privateKey, publicJwk: keyA.publicJwk };
    await expect(signDocument({ ...base, identity: { name: "", email: "" } })).rejects.toMatchObject({ code: "INVALID_IDENTITY" });
    await expect(signDocument({ ...base, bytes: new Uint8Array(0), identity: { name: "Alice", email: "" } })).rejects.toMatchObject({ code: "EMPTY_INPUT" });
    await expect(
      signDocument({ ...base, publicJwk: keyB.publicJwk, identity: { name: "Alice", email: "" } })
    ).rejects.toMatchObject({ code: "KEY_MISMATCH" });
  });
});
