import { describe, it, expect } from "vitest";
import {
  validateDocumentFile, readDocument, getExtension, formatBytes, MAX_DOCUMENT_BYTES,
} from "../services/files.js";

describe("validasi dokumen", () => {
  it("menerima format yang didukung", () => {
    for (const n of ["a.pdf", "b.DOCX", "c.txt", "d.png", "e.jpg", "f.jpeg", "g.gif", "h.webp", "i.bmp"]) {
      expect(() => validateDocumentFile({ name: n, size: 10 })).not.toThrow();
    }
  });
  it("menolak format tidak didukung", () => {
    for (const n of ["a.exe", "b.js", "c", "d.pdf.exe", ".pdf"]) {
      expect(() => validateDocumentFile({ name: n, size: 10 })).toThrow(/tidak didukung/);
    }
  });
  it("menolak berkas kosong, terlalu besar, dan tidak ada", () => {
    expect(() => validateDocumentFile({ name: "a.txt", size: 0 })).toThrow(/kosong/);
    expect(() => validateDocumentFile({ name: "a.txt", size: MAX_DOCUMENT_BYTES + 1 })).toThrow(/terlalu besar/);
    expect(() => validateDocumentFile(null)).toThrow();
  });
  it("readDocument mengembalikan byte asli tanpa perubahan", async () => {
    const raw = new Uint8Array([0, 1, 2, 250, 251, 13, 10]);
    const d = await readDocument(new File([raw], "x.txt", { type: "text/plain" }));
    expect([...d.bytes]).toEqual([...raw]);
    expect(d.size).toBe(7);
  });
  it("utilitas nama dan ukuran", () => {
    expect(getExtension("Laporan.Final.PDF")).toBe("pdf");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
  });
});
