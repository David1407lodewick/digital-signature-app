import { describe, it, expect } from "vitest";
import { createHash } from "node:crypto";
import { sha256Hex, sha256Base64, hashDocument, hammingDistanceBits } from "../crypto/hash.js";

const enc = (s) => new TextEncoder().encode(s);

describe("SHA-256", () => {
  it("vektor uji standar NIST", async () => {
    expect(await sha256Hex(enc("abc"))).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await sha256Hex(enc(""))).toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    expect(await sha256Hex(enc("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"))).toBe(
      "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
    );
  });
  it("sama dengan implementasi independen (node:crypto) untuk byte acak", async () => {
    const bytes = crypto.getRandomValues(new Uint8Array(5000));
    expect(await sha256Hex(bytes)).toBe(createHash("sha256").update(bytes).digest("hex"));
    expect(await sha256Base64(bytes)).toBe(createHash("sha256").update(bytes).digest("base64"));
  });
  it("hashDocument: 32 byte, hex 64 karakter, Base64 44 karakter", async () => {
    const h = await hashDocument(enc("Halo dunia"));
    expect(h.digest.length).toBe(32);
    expect(h.hex).toMatch(/^[0-9a-f]{64}$/);
    expect(h.base64.length).toBe(44);
    expect(h.size).toBe(10);
  });
  it("hashDocument menolak dokumen kosong", async () => {
    await expect(hashDocument(new Uint8Array(0))).rejects.toMatchObject({ code: "EMPTY_INPUT" });
  });
  it("hash dihitung dari byte asli: byte biner dan UTF-8 tidak diubah", async () => {
    const bin = new Uint8Array([0, 255, 128, 13, 10, 0]);
    expect(await sha256Hex(bin)).toBe(createHash("sha256").update(bin).digest("hex"));
  });
  it("avalanche effect: satu karakter berubah -> sekitar separuh bit berbeda", async () => {
    const a = await sha256Hex(enc("Halo dunia"));
    const b = await sha256Hex(enc("Halo Dunia"));
    expect(a).not.toBe(b);
    const d = hammingDistanceBits(a, b);
    expect(d).toBeGreaterThan(80);
    expect(d).toBeLessThan(176);
  });
  it("hammingDistanceBits dasar", () => {
    expect(hammingDistanceBits("00", "ff")).toBe(8);
    expect(hammingDistanceBits("ab", "ab")).toBe(0);
    expect(() => hammingDistanceBits("ab", "abcd")).toThrow();
  });
});
