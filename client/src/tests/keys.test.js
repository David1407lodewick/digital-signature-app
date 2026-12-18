import { describe, it, expect, beforeAll } from "vitest";
import {
  createKeyMaterial, loadPrivateKey, parsePublicKeyText, parsePrivateKeyText,
  importPublicKey, validateIdentity, fileSlug, buildPublicBundle,
  fingerprintFromJwk, validatePublicJwk, SIGN_ALGORITHM,
} from "../crypto/keys.js";
import { encryptPrivateJwk, decryptPrivateJwk } from "../crypto/protect.js";
import { base64UrlToBytes, bytesToBase64Url, bytesToBase64, base64ToBytes } from "../crypto/encoding.js";

let A, B;
beforeAll(async () => {
  A = await createKeyMaterial({ name: "Alice", email: "alice@example.com" });
  B = await createKeyMaterial({ name: "Bob", email: "" });
});

describe("Key Pair Generation (P-256)", () => {
  it("menghasilkan JWK publik tanpa komponen privat", () => {
    expect(A.publicJwk.kty).toBe("EC");
    expect(A.publicJwk.crv).toBe("P-256");
    expect(A.publicJwk.d).toBeUndefined();
    expect(base64UrlToBytes(A.publicJwk.x).length).toBe(32);
    expect(base64UrlToBytes(A.publicJwk.y).length).toBe(32);
  });
  it("JWK privat memuat d 32 byte", () => {
    expect(base64UrlToBytes(A.privateJwk.d).length).toBe(32);
  });
  it("PEM berlabel benar", () => {
    expect(A.publicPem).toMatch(/^-----BEGIN PUBLIC KEY-----/);
    expect(A.privatePem).toMatch(/^-----BEGIN PRIVATE KEY-----/);
  });
  it("dua pasangan kunci berbeda dan fingerprint berbeda (64 hex)", () => {
    expect(A.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(A.fingerprint).not.toBe(B.fingerprint);
    expect(A.privateJwk.d).not.toBe(B.privateJwk.d);
  });
  it("fingerprint deterministik dari JWK dan dari PEM", async () => {
    expect(await fingerprintFromJwk(A.publicJwk)).toBe(A.fingerprint);
    const parsed = await parsePublicKeyText(A.publicPem);
    expect(await fingerprintFromJwk(parsed.jwk)).toBe(A.fingerprint);
  });
});

describe("Muat ulang kunci privat", () => {
  it("JWK -> kunci dapat dipakai menandatangani dan cocok dengan kunci publik", async () => {
    const r = await loadPrivateKey(JSON.stringify(A.privateJwk));
    expect(r.fingerprint).toBe(A.fingerprint);
    const msg = new TextEncoder().encode("uji");
    const sig = await crypto.subtle.sign(SIGN_ALGORITHM, r.privateKey, msg);
    expect(sig.byteLength).toBe(64);
    const pub = await importPublicKey(A.publicJwk);
    expect(await crypto.subtle.verify(SIGN_ALGORITHM, pub, sig, msg)).toBe(true);
  });
  it("PEM PKCS#8 dapat dimuat", async () => {
    const r = await loadPrivateKey(A.privatePem);
    expect(r.fingerprint).toBe(A.fingerprint);
  });
  it("kunci privat hasil import tidak dapat diekspor", async () => {
    const r = await loadPrivateKey(JSON.stringify(A.privateJwk));
    expect(r.privateKey.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("jwk", r.privateKey)).rejects.toThrow();
  });
  it("komponen x,y milik kunci lain terdeteksi", async () => {
    const mixed = { ...A.privateJwk, x: B.publicJwk.x, y: B.publicJwk.y };
    await expect(loadPrivateKey(JSON.stringify(mixed))).rejects.toMatchObject({
      code: expect.stringMatching(/KEY_MISMATCH|INVALID_KEY/),
    });
  });
});

describe("Kunci publik", () => {
  it("menerima JWK, PEM, dan paket identitas", async () => {
    expect((await parsePublicKeyText(JSON.stringify(A.publicJwk))).source).toBe("jwk");
    expect((await parsePublicKeyText(A.publicPem)).source).toBe("pem");
    const bundle = buildPublicBundle(A);
    const p = await parsePublicKeyText(JSON.stringify(bundle));
    expect(p.source).toBe("bundle");
    expect(p.identity.name).toBe("Alice");
  });
  it("paket yang fingerprint-nya diubah ditolak", async () => {
    const bundle = { ...buildPublicBundle(A), fingerprint: "0".repeat(64) };
    await expect(parsePublicKeyText(JSON.stringify(bundle))).rejects.toThrow(/Fingerprint/);
  });
  it("kunci privat ditolak sebagai kunci publik", async () => {
    await expect(parsePublicKeyText(JSON.stringify(A.privateJwk))).rejects.toMatchObject({ code: "IS_PRIVATE_KEY" });
    await expect(parsePublicKeyText(A.privatePem)).rejects.toMatchObject({ code: "IS_PRIVATE_KEY" });
  });
  it("kunci publik ditolak sebagai kunci privat", async () => {
    await expect(parsePrivateKeyText(JSON.stringify(A.publicJwk))).rejects.toMatchObject({ code: "NOT_PRIVATE_KEY" });
    await expect(parsePrivateKeyText(A.publicPem)).rejects.toMatchObject({ code: "NOT_PRIVATE_KEY" });
  });
  it("input kosong ditolak", async () => {
    await expect(parsePublicKeyText("")).rejects.toMatchObject({ code: "EMPTY_INPUT" });
    await expect(parsePublicKeyText("   ")).rejects.toMatchObject({ code: "EMPTY_INPUT" });
    await expect(parsePrivateKeyText("")).rejects.toMatchObject({ code: "EMPTY_INPUT" });
  });
  it("teks bukan JSON/PEM ditolak", async () => {
    await expect(parsePublicKeyText("halo dunia")).rejects.toMatchObject({ code: "INVALID_FORMAT" });
  });
  it("kurva selain P-256 ditolak", async () => {
    const p384 = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-384" }, true, ["sign", "verify"]);
    const j = await crypto.subtle.exportKey("jwk", p384.publicKey);
    expect(() => validatePublicJwk(j)).toThrow(/P-256/);
  });
  it("titik di luar kurva ditolak", async () => {
    const bad = {
      kty: "EC", crv: "P-256",
      x: bytesToBase64Url(new Uint8Array(32).fill(1)),
      y: bytesToBase64Url(new Uint8Array(32).fill(2)),
    };
    await expect(importPublicKey(bad)).rejects.toMatchObject({ code: "INVALID_KEY" });
  });
  it("koordinat dengan panjang salah ditolak", () => {
    expect(() => validatePublicJwk({ kty: "EC", crv: "P-256", x: "AAAA", y: "AAAA" })).toThrow(/32 byte/);
  });
});

describe("Perlindungan passphrase", () => {
  it("enkripsi lalu dekripsi mengembalikan JWK yang sama", async () => {
    const env = await encryptPrivateJwk(A.privateJwk, "rahasia-kuat-123");
    expect(env.ciphertext).not.toContain(A.privateJwk.d);
    expect(await decryptPrivateJwk(env, "rahasia-kuat-123")).toEqual(A.privateJwk);
  });
  it("berkas terenkripsi dapat dimuat lewat loadPrivateKey", async () => {
    const env = await encryptPrivateJwk(A.privateJwk, "rahasia-kuat-123");
    const r = await loadPrivateKey(JSON.stringify(env), "rahasia-kuat-123");
    expect(r.fingerprint).toBe(A.fingerprint);
  });
  it("passphrase kosong -> diminta; salah -> ditolak", async () => {
    const env = await encryptPrivateJwk(A.privateJwk, "rahasia-kuat-123");
    await expect(loadPrivateKey(JSON.stringify(env))).rejects.toMatchObject({ code: "NEEDS_PASSPHRASE" });
    await expect(loadPrivateKey(JSON.stringify(env), "salah-salah")).rejects.toMatchObject({ code: "WRONG_PASSPHRASE" });
  });
  it("ciphertext yang diubah ditolak", async () => {
    const env = await encryptPrivateJwk(A.privateJwk, "rahasia-kuat-123");
    const ct = base64ToBytes(env.ciphertext);
    ct[5] ^= 1;
    await expect(
      decryptPrivateJwk({ ...env, ciphertext: bytesToBase64(ct) }, "rahasia-kuat-123")
    ).rejects.toMatchObject({ code: "WRONG_PASSPHRASE" });
  });
  it("passphrase pendek ditolak; salt/iv acak tiap enkripsi", async () => {
    await expect(encryptPrivateJwk(A.privateJwk, "pendek")).rejects.toMatchObject({ code: "WEAK_PASSPHRASE" });
    const e1 = await encryptPrivateJwk(A.privateJwk, "rahasia-kuat-123");
    const e2 = await encryptPrivateJwk(A.privateJwk, "rahasia-kuat-123");
    expect(e1.salt).not.toBe(e2.salt);
    expect(e1.iv).not.toBe(e2.iv);
  });
  it("parameter iterasi tidak wajar ditolak", async () => {
    const env = await encryptPrivateJwk(A.privateJwk, "rahasia-kuat-123");
    await expect(decryptPrivateJwk({ ...env, iterations: 1 }, "rahasia-kuat-123")).rejects.toMatchObject({ code: "INVALID_FORMAT" });
  });
});

describe("Identitas dan nama berkas", () => {
  it("validasi identitas", () => {
    expect(validateIdentity({ name: "", email: "" }).ok).toBe(false);
    expect(validateIdentity({ name: "A", email: "" }).ok).toBe(false);
    expect(validateIdentity({ name: "Alice", email: "bukan-email" }).errors.email).toBeTruthy();
    expect(validateIdentity({ name: " Alice ", email: "a@b.co" }).identity.name).toBe("Alice");
    expect(validateIdentity({ name: "Alice" }).ok).toBe(true);
  });
  it("slug nama berkas aman", () => {
    expect(fileSlug("Álice Wonder/../x")).toBe("alice-wonder-x");
    expect(fileSlug("***")).toBe("kunci");
  });
});
