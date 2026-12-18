import { describe, it, expect } from "vitest";

const toHex = (buf) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

describe("Lingkungan Web Crypto", () => {
  it("crypto.subtle tersedia", () => {
    expect(globalThis.crypto?.subtle).toBeDefined();
  });

  it("SHA-256 dari 'abc' sesuai vektor uji standar", async () => {
    const data = new TextEncoder().encode("abc");
    const digest = await crypto.subtle.digest("SHA-256", data);
    expect(toHex(digest)).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    expect(digest.byteLength).toBe(32);
  });

  it("dapat membuat pasangan kunci ECDSA P-256", async () => {
    const pair = await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"]
    );
    const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
    expect(jwk.crv).toBe("P-256");
    expect(jwk.d).toBeUndefined();
  });
});
