import { describe, it, expect } from "vitest";
import {
  bytesToHex, hexToBytes, bytesToBase64, base64ToBytes,
  bytesToBase64Url, base64UrlToBytes, derToPem, pemToDer, formatFingerprint,
} from "../crypto/encoding.js";

describe("encoding", () => {
  it("hex bolak-balik", () => {
    const b = new Uint8Array([0, 1, 15, 16, 255]);
    expect(bytesToHex(b)).toBe("00010f10ff");
    expect([...hexToBytes("00010f10ff")]).toEqual([...b]);
  });
  it("hex tidak valid ditolak", () => {
    expect(() => hexToBytes("abc")).toThrow();
    expect(() => hexToBytes("zz")).toThrow();
  });
  it("base64 dan base64url bolak-balik", () => {
    const b = new Uint8Array([251, 255, 254, 1, 2]);
    expect([...base64ToBytes(bytesToBase64(b))]).toEqual([...b]);
    const u = bytesToBase64Url(b);
    expect(u).not.toMatch(/[+/=]/);
    expect([...base64UrlToBytes(u)]).toEqual([...b]);
  });
  it("base64 tidak valid ditolak", () => {
    expect(() => base64ToBytes("")).toThrow();
    expect(() => base64ToBytes("***")).toThrow();
    expect(() => base64UrlToBytes("a")).toThrow();
  });
  it("PEM bolak-balik dan label salah ditolak", () => {
    const der = new Uint8Array(100).map((_, i) => i);
    const pem = derToPem(der, "PUBLIC KEY");
    expect(pem.startsWith("-----BEGIN PUBLIC KEY-----\n")).toBe(true);
    expect([...pemToDer(pem, "PUBLIC KEY")]).toEqual([...der]);
    expect(() => pemToDer(pem, "PRIVATE KEY")).toThrow(/Label PEM/);
    expect(() => pemToDer("bukan pem")).toThrow();
  });
  it("format fingerprint", () => {
    expect(formatFingerprint("abcd12")).toBe("AB:CD:12");
  });
});
