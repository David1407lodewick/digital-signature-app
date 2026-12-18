import { useState } from "react";
import { readDocument, readTextFile, formatBytes, ALLOWED_DOCUMENT_ACCEPT, MAX_DOCUMENT_BYTES } from "../services/files.js";
import { parsePublicKeyText, fingerprintFromJwk } from "../crypto/keys.js";
import { parseSignatureText } from "../crypto/schema.js";
import { verifyDocument } from "../crypto/verify.js";
import { recordActivity } from "../services/api.js";
import { formatFingerprint } from "../crypto/encoding.js";
import FileDropzone from "../components/FileDropzone.jsx";
import ProgressSteps from "../components/ProgressSteps.jsx";

const card = "rounded-lg border border-slate-200 bg-white p-4 sm:p-5";
const btn = "rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50";
const steps = [
  { key: "hash", label: "Menghitung SHA-256 dan membandingkan hash" },
  { key: "key", label: "Memeriksa fingerprint kunci publik" },
  { key: "verify", label: "Memverifikasi ECDSA P-256" },
];

export default function VerifyDocument() {
  const [document, setDocument] = useState(null);
  const [signature, setSignature] = useState(null);
  const [publicKey, setPublicKey] = useState(null);
  const [names, setNames] = useState({ document: "", signature: "", key: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [stepState, setStepState] = useState({});

  function resetResult() { setResult(null); setError(""); setStepState({}); }

  async function onDocument(file) {
    resetResult();
    try {
      const d = await readDocument(file);
      setDocument(d); setNames(n => ({ ...n, document: file.name }));
    } catch (e) { setDocument(null); setError(e.message); }
  }
  async function onSignature(file) {
    resetResult();
    try {
      const text = await readTextFile(file);
      const parsed = parseSignatureText(text);
      setSignature(parsed); setNames(n => ({ ...n, signature: file.name }));
    } catch (e) { setSignature(null); setError(e.message); }
  }
  async function onPublicKey(file) {
    resetResult();
    try {
      const text = await readTextFile(file);
      const parsed = await parsePublicKeyText(text);
      setPublicKey({ ...parsed, fingerprint: await fingerprintFromJwk(parsed.jwk) }); setNames(n => ({ ...n, key: file.name }));
    } catch (e) { setPublicKey(null); setError(e.message); }
  }

  async function runVerification() {
    setError(""); setResult(null); setStepState({});
    if (!document) return setError("Pilih dokumen asli terlebih dahulu.");
    if (!signature) return setError("Unggah berkas signature JSON terlebih dahulu.");
    if (!publicKey) return setError("Unggah atau pilih kunci publik tepercaya terlebih dahulu.");
    setBusy(true);
    const states = {};
    try {
      const r = await verifyDocument({
        bytes: document.bytes, signatureDocument: signature, publicJwk: publicKey.jwk,
        onStep: (key) => {
          const i = steps.findIndex(s => s.key === key);
          steps.forEach((s, n) => { if (n < i) states[s.key] = "done"; });
          states[key] = "active"; setStepState({ ...states });
        },
      });
      steps.forEach(s => { states[s.key] = "done"; });
      setStepState({ ...states }); setResult(r);
      if (sessionStorage.getItem("ds_access_token")) {
        recordActivity({ action: r.signatureValid ? "DOC_VERIFIED_VALID" : "DOC_VERIFIED_INVALID", document_name: doc.name, detail: "Hasil verifikasi dihitung di browser." }).catch(() => {});
      }
    } catch (e) { setError(`Verifikasi gagal diproses: ${e.message}`); }
    finally { setBusy(false); }
  }

  function reset() {
    setDocument(null); setSignature(null); setPublicKey(null);
    setNames({ document: "", signature: "", key: "" });
    setError(""); setResult(null); setStepState({});
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className={card}>
        <h2 className="text-xl font-semibold">Verifikasi Dokumen (Bob)</h2>
        <p className="mt-1 text-sm text-slate-600">
          Pilih dokumen, signature JSON, dan kunci publik pengirim dari sumber tepercaya. Seluruh hash dan
          verifikasi ECDSA dilakukan di browser. Public key yang tertanam dalam JSON hanya dibandingkan,
          tidak otomatis dipercaya atau digunakan sebagai kunci verifikasi.
        </p>
      </section>

      <section className={card}>
        <h3 className="font-semibold">1. Pilih dokumen asli</h3>
        <div className="mt-3">
          <FileDropzone label="Unggah dokumen yang diterima" hint={`Format dokumen yang didukung. Maksimal ${formatBytes(MAX_DOCUMENT_BYTES)}.`}
            accept={ALLOWED_DOCUMENT_ACCEPT} onFile={onDocument} fileName={names.document} />
        </div>
      </section>

      <section className={card}>
        <h3 className="font-semibold">2. Unggah signature JSON</h3>
        <p className="mt-1 text-sm text-slate-600">Gunakan file .signature.json hasil Tahap 4.</p>
        <div className="mt-3">
          <FileDropzone label="Unggah berkas signature" hint="JSON berisi hash, signature r/s, identitas, dan public key." accept=".json" onFile={onSignature} fileName={names.signature} />
        </div>
      </section>

      <section className={card}>
        <h3 className="font-semibold">3. Pilih kunci publik tepercaya</h3>
        <p className="mt-1 text-sm text-slate-600">
          Unggah file public JWK, PEM, atau public-key bundle. Jangan mengandalkan public key yang hanya
          disertakan di dalam signature JSON.
        </p>
        <div className="mt-3">
          <FileDropzone label="Unggah kunci publik pengirim" hint="Format .jwk, .json, atau .pem. Kunci privat akan ditolak." accept=".jwk,.json,.pem" onFile={onPublicKey} fileName={names.key} />
        </div>
        {publicKey && (
          <div className="mt-3 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">
            <p className="font-medium">Kunci publik berhasil dimuat ({publicKey.source}).</p>
            <p className="mt-1 break-all font-mono text-xs">Fingerprint: {formatFingerprint(publicKey.fingerprint)}</p>
            <p className="mt-1 text-xs">Kunci ini akan digunakan untuk verifikasi ECDSA.</p>
          </div>
        )}
      </section>

      <section className={card}>
        <h3 className="font-semibold">4. Jalankan verifikasi</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={runVerification} disabled={busy} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">{busy ? "Memverifikasi..." : "Verifikasi Dokumen"}</button>
          <button type="button" onClick={reset} disabled={busy} className={btn}>Reset</button>
        </div>
        {Object.keys(stepState).length > 0 && <div className="mt-4"><ProgressSteps steps={steps} state={stepState} /></div>}
        {error && <p role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </section>

      {result && (
        <section className={card} aria-live="polite">
          <h3 className={`text-lg font-semibold ${result.status === "VALID" ? "text-emerald-700" : "text-red-700"}`}>
            Hasil: {result.status}
          </h3>
          <p className="mt-1 text-sm text-slate-600">Dokumen: {result.documentName} · Penandatangan: {result.signer.name}</p>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-md bg-slate-50 p-3"><dt className="text-slate-500">Hash dokumen cocok</dt><dd className="font-semibold">{result.hashMatch ? "YA" : "TIDAK"}</dd></div>
            <div className="rounded-md bg-slate-50 p-3"><dt className="text-slate-500">Verifikasi ECDSA</dt><dd className="font-semibold">{result.signatureValid ? "VALID" : "TIDAK VALID"}</dd></div>
            <div className="rounded-md bg-slate-50 p-3"><dt className="text-slate-500">Fingerprint kunci cocok dengan JSON</dt><dd className="font-semibold">{result.keyMatch ? "YA" : "TIDAK"}</dd></div>
            <div className="rounded-md bg-slate-50 p-3"><dt className="text-slate-500">Identitas</dt><dd>{result.signer.name}{result.signer.email ? ` (${result.signer.email})` : ""}</dd></div>
          </dl>
          <div className="mt-4 space-y-2 text-xs">
            <p className="text-slate-500">SHA-256 dokumen yang dihitung ulang</p>
            <p className="break-all font-mono">{result.calculatedHash}</p>
            <p className="text-slate-500">SHA-256 pada signature JSON</p>
            <p className="break-all font-mono">{result.expectedHash}</p>
            <p className="text-slate-500">Fingerprint kunci publik yang dipilih</p>
            <p className="break-all font-mono">{result.selectedFingerprint}</p>
          </div>
          <p className="mt-4 rounded-md bg-amber-50 p-3 text-xs text-amber-800">
            Status VALID ditentukan oleh keberhasilan ECDSA atas byte dokumen menggunakan kunci publik pilihan penerima. Hash dan kecocokan fingerprint tetap dilaporkan secara terpisah.
            Kecocokan fingerprint dengan public key tertanam ditampilkan sebagai informasi tambahan. Timestamp dan
            identitas dalam JSON bukan bagian dari data yang ditandatangani.
          </p>
        </section>
      )}
    </div>
  );
}
