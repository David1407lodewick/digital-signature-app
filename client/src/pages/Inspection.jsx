import { useState } from "react";
import { parseSignatureText } from "../crypto/schema.js";
import { inspectSignatureDocument } from "../crypto/inspection.js";
import { hashDocument } from "../crypto/hash.js";
import { readDocument, readTextFile, formatBytes, ALLOWED_DOCUMENT_ACCEPT, MAX_DOCUMENT_BYTES } from "../services/files.js";
import { formatFingerprint } from "../crypto/encoding.js";
import FileDropzone from "../components/FileDropzone.jsx";

const card = "rounded-lg border border-slate-200 bg-white p-4 sm:p-5";
const btn = "rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50";

function shorten(value, head = 20, tail = 12) {
  if (!value || value.length <= head + tail + 3) return value || "—";
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

function Info({ label, children, mono = false }) {
  return (
    <div className="min-w-0 rounded-md bg-slate-50 p-3">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className={`mt-1 break-all text-sm ${mono ? "font-mono" : "font-medium"}`}>{children || "—"}</dd>
    </div>
  );
}

export default function Inspection() {
  const [report, setReport] = useState(null);
  const [signatureName, setSignatureName] = useState("");
  const [document, setDocument] = useState(null);
  const [documentName, setDocumentName] = useState("");
  const [hashCheck, setHashCheck] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSignature(file) {
    setError(""); setReport(null); setHashCheck(null);
    try {
      const raw = await readTextFile(file);
      const parsed = parseSignatureText(raw);
      const next = await inspectSignatureDocument(parsed);
      setReport(next);
      setSignatureName(file.name);
    } catch (e) {
      setReport(null);
      setSignatureName("");
      setError(e.message || "Gagal membaca signature JSON.");
    }
  }

  async function onDocument(file) {
    setError(""); setHashCheck(null);
    try {
      const next = await readDocument(file);
      setDocument(next);
      setDocumentName(file.name);
    } catch (e) {
      setDocument(null); setDocumentName("");
      setError(e.message);
    }
  }

  async function compareHash() {
    if (!report) return;
    if (!document) { setError("Pilih dokumen asli terlebih dahulu untuk membandingkan hash."); return; }
    setBusy(true); setError(""); setHashCheck(null);
    try {
      const result = await hashDocument(document.bytes);
      setHashCheck({ calculated: result.hex, matches: result.hex.toLowerCase() === report.documentHash });
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  function reset() {
    setReport(null); setSignatureName(""); setDocument(null); setDocumentName("");
    setHashCheck(null); setError("");
  }

  const dateLabel = report ? new Date(report.timestamp).toLocaleString("id-ID", { dateStyle: "long", timeStyle: "medium", timeZone: "Asia/Jakarta" }) : "";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Tahap 6</p>
            <h2 className="mt-1 text-xl font-semibold">Panel Inspeksi Kriptografi</h2>
            <p className="mt-1 max-w-3xl text-sm text-slate-600">
              Periksa metadata signature, hash, komponen ECDSA, identitas penandatangan, dan fingerprint kunci publik.
              Panel ini bersifat inspeksi; bukan pengganti verifikasi dokumen pada menu Verifikasi.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">Private key tidak ditampilkan</span>
        </div>
      </section>

      <section className={card}>
        <h3 className="font-semibold">1. Unggah signature JSON</h3>
        <p className="mt-1 text-sm text-slate-600">Pilih berkas hasil dari menu Tanda Tangan. Berkas akan diperiksa strukturnya sebelum metadata ditampilkan.</p>
        <div className="mt-3">
          <FileDropzone label="Unggah signature JSON" hint="Berkas .json yang berisi document_hash, signature r/s, identitas, timestamp, dan public key." accept=".json" onFile={onSignature} fileName={signatureName} />
        </div>
        {error && <p role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </section>

      {report && (
        <>
          <section className={card} aria-live="polite">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">2. Ringkasan inspeksi</h3>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">Struktur signature valid</span>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Info label="Nama dokumen">{report.documentName}</Info>
              <Info label="Penandatangan">{report.signer.name}</Info>
              <Info label="Email">{report.signer.email || "Tidak dicantumkan"}</Info>
              <Info label="Waktu pada metadata">{dateLabel}</Info>
              <Info label="Algoritma hash">{report.hashAlgorithm}</Info>
              <Info label="Algoritma tanda tangan">{report.signatureAlgorithm}</Info>
              <Info label="Kurva elliptic curve">{report.curve}</Info>
              <Info label="Ukuran hash">256 bit (32 byte)</Info>
              <Info label="Format signature">ECDSA r || s (64 byte)</Info>
            </dl>
          </section>

          <section className={card}>
            <h3 className="font-semibold">3. Pemeriksaan hash dokumen</h3>
            <p className="mt-1 text-sm text-slate-600">Hash yang tercantum dalam signature JSON. Unggah dokumen asli untuk menghitung ulang dan membandingkannya.</p>
            <p className="mt-3 break-all rounded-md bg-slate-50 p-3 font-mono text-xs">{report.documentHash}</p>
            <div className="mt-4">
              <FileDropzone label="Unggah dokumen asli (opsional)" hint={`Format dokumen didukung. Maksimal ${formatBytes(MAX_DOCUMENT_BYTES)}.`} accept={ALLOWED_DOCUMENT_ACCEPT} onFile={onDocument} fileName={documentName} />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={compareHash} disabled={busy || !document} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">{busy ? "Menghitung..." : "Hitung ulang & bandingkan hash"}</button>
              <button type="button" onClick={() => { setDocument(null); setDocumentName(""); setHashCheck(null); }} disabled={busy || !document} className={btn}>Hapus dokumen</button>
            </div>
            {hashCheck && (
              <div className={`mt-3 rounded-md p-3 text-sm ${hashCheck.matches ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
                <p className="font-semibold">{hashCheck.matches ? "Hash cocok" : "Hash tidak cocok"}</p>
                <p className="mt-1 break-all font-mono text-xs">Hasil hitung: {hashCheck.calculated}</p>
                <p className="mt-1 text-xs">{hashCheck.matches ? "Byte dokumen yang dipilih menghasilkan SHA-256 yang sama dengan metadata signature." : "Dokumen berbeda dari dokumen yang hash-nya dicantumkan dalam signature."}</p>
              </div>
            )}
          </section>

          <section className={card}>
            <h3 className="font-semibold">4. Detail tanda tangan ECDSA</h3>
            <p className="mt-1 text-sm text-slate-600">r dan s merupakan komponen publik dari tanda tangan, bukan private key.</p>
            <div className="mt-3 space-y-3">
              <div><p className="text-xs text-slate-500">Komponen r (hex, 32 byte)</p><p className="mt-1 break-all rounded-md bg-slate-50 p-3 font-mono text-xs">{report.signature.r}</p></div>
              <div><p className="text-xs text-slate-500">Komponen s (hex, 32 byte)</p><p className="mt-1 break-all rounded-md bg-slate-50 p-3 font-mono text-xs">{report.signature.s}</p></div>
            </div>
          </section>

          <section className={card}>
            <h3 className="font-semibold">5. Informasi kunci publik</h3>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2">
              <Info label="Jenis kunci">{report.publicKey.kty}</Info>
              <Info label="Kurva">{report.publicKey.crv}</Info>
              <Info label="Koordinat publik X" mono>{shorten(report.publicKey.x, 24, 12)}</Info>
              <Info label="Koordinat publik Y" mono>{shorten(report.publicKey.y, 24, 12)}</Info>
              <Info label="Fingerprint hasil perhitungan" mono>{formatFingerprint(report.calculatedFingerprint)}</Info>
              <Info label="Fingerprint pada identitas" mono>{report.declaredFingerprint ? formatFingerprint(report.declaredFingerprint) : "Tidak dicantumkan"}</Info>
            </dl>
            {report.fingerprintMatch !== null && (
              <p className={`mt-3 rounded-md p-3 text-sm ${report.fingerprintMatch ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                {report.fingerprintMatch ? "Fingerprint cocok dengan metadata identitas." : "Peringatan: fingerprint kunci publik berbeda dari fingerprint pada identitas."}
              </p>
            )}
            <p className="mt-3 rounded-md bg-amber-50 p-3 text-xs text-amber-800">
              Public key yang tertanam di signature JSON adalah informasi untuk inspeksi. Jangan otomatis mempercayainya sebagai identitas pengirim; gunakan kunci publik tepercaya pada proses Verifikasi.
            </p>
          </section>

          <section className={card}>
            <h3 className="font-semibold">6. Catatan keamanan</h3>
            <ul className="mt-3 space-y-2 text-sm text-slate-700">
              <li className="flex gap-2"><span className="font-semibold text-emerald-700">✓</span><span>Private key tidak ditemukan pada signature JSON yang diterima dan tidak pernah ditampilkan oleh panel ini.</span></li>
              <li className="flex gap-2"><span className="font-semibold text-amber-700">!</span><span>Timestamp <strong>tidak dilindungi oleh tanda tangan</strong>; timestamp hanya metadata karena yang ditandatangani adalah byte dokumen.</span></li>
              <li className="flex gap-2"><span className="font-semibold text-amber-700">!</span><span>Inspeksi struktur dan fingerprint bukan bukti bahwa tanda tangan valid. Jalankan proses pada menu Verifikasi dengan public key tepercaya.</span></li>
            </ul>
          </section>
        </>
      )}

      <div className="flex justify-end">
        <button type="button" onClick={reset} className={btn}>Reset inspeksi</button>
      </div>
    </div>
  );
}
