import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { KeySessionProvider } from "../context/KeySession.jsx";
import KeyGenerator from "../pages/KeyGenerator.jsx";
import SignDocument from "../pages/SignDocument.jsx";
import VerifyDocument from "../pages/VerifyDocument.jsx";
import Inspection from "../pages/Inspection.jsx";

const render = (Page) =>
  renderToString(
    createElement(MemoryRouter, null, createElement(KeySessionProvider, null, createElement(Page)))
  );

describe("UI smoke test (render server-side)", () => {
  it("halaman Pembuat Kunci dirender tanpa error", () => {
    const html = render(KeyGenerator);
    expect(html).toContain("Pembuat Kunci ECDSA");
    expect(html).toContain("Buat Pasangan Kunci");
    expect(html).toContain("Uji Muat Ulang Kunci Privat");
    expect(html).not.toContain("Private key (JWK)");
  });
  it("halaman Tanda Tangan dirender tanpa error", () => {
    const html = render(SignDocument);
    expect(html).toContain("Tanda Tangan Dokumen (Alice)");
    expect(html).toContain("Sign Document");
    expect(html).toContain("Reset");
    expect(html).not.toContain("Download Signature"); // belum ada hasil
  });
  it("halaman Verifikasi dirender tanpa error", () => {
    const html = render(VerifyDocument);
    expect(html).toContain("Verifikasi Dokumen (Bob)");
    expect(html).toContain("Verifikasi Dokumen");
    expect(html).toContain("kunci publik tepercaya");
  });
  it("halaman Inspeksi dirender tanpa menampilkan private key", () => {
    const html = render(Inspection);
    expect(html).toContain("Panel Inspeksi Kriptografi");
    expect(html).toContain("Private key tidak ditampilkan");
    expect(html).toContain("Unggah signature JSON");
    expect(html).not.toContain("Private key (JWK)");
  });
});
