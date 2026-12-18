import { useState } from "react";
import { Link } from "react-router-dom";
import { useKeySession } from "../context/KeySession.jsx";
import { loadPrivateKey, validateIdentity, fileSlug, publicJwkToPem } from "../crypto/keys.js";
import { hashDocument } from "../crypto/hash.js";
import { signDocument } from "../crypto/sign.js";
import { formatFingerprint } from "../crypto/encoding.js";
import {
  readDocument, readTextFile, formatBytes, ALLOWED_DOCUMENT_ACCEPT, MAX_DOCUMENT_BYTES,
} from "../services/files.js";
import { downloadText } from "../services/download.js";
import FileDropzone from "../components/FileDropzone.jsx";
import ProgressSteps from "../components/ProgressSteps.jsx";
import KeyBox from "../components/KeyBox.jsx";
import { recordActivity } from "../services/api.js";

const STEPS = [
  { key: "hash", label: "Menghitung SHA-256 dari byte dokumen" },
  { key: "sign", label: "Menandatangani dengan ECDSA P-256" },
  { key: "build", label: "Menyusun berkas signature (JSON)" },
];
const btn = "rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50";
const card = "rounded-lg border border-slate-200 bg-white p-4 sm:p-5";

export default function SignDocument() {
  const { material } = useKeySession();

  const [doc, setDoc] = useState(null);
  const [docError, setDocError] = useState("");

  const [key, setKey] = useState(null); // { privateKey, publicJwk, fingerprint, source }
  const [keyError, setKeyError] = useState("");
  const [keyFile, setKeyFile] = useState({ name: "", text: "" });
  const [needPass, setNeedPass] = useState(false);
  const [pass, setPass] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const [signing, setSigning] = useState(false);
  const [stepState, setStepState] = useState({});
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function onDocument(file) {
    setResult(null); setError(""); setNotice(""); setDocError(""); setStepState({});
    try {
      const d = await readDocument(file);
      const h = await hashDocument(d.bytes);
      setDoc({ ...d, hashHex: h.hex, hashBase64: h.base64 });
    } catch (err) {
      setDoc(null);
      setDocError(err.message);
    }
  }

  async function attemptKey(text, p, label) {
    setKeyBusy(true);
    setKeyError("");
    try {
      const r = await loadPrivateKey(text, p);
      setKey({ privateKey: r.privateKey, publicJwk: r.publicJwk, fingerprint: r.fingerprint, source: label });
      setNeedPass(false);
      setPass("");
      setKeyFile((k) => ({ ...k, text: "" })); // jangan simpan teks kunci di state
      setResult(null);
      return true;
    } catch (err) {
      setKey(null);
      if (err.code === "NEEDS_PASSPHRASE") setNeedPass(true);
      else {
        setKeyError(err.message);
        if (err.code !== "WRONG_PASSPHRASE") setNeedPass(false);
      }
      return false;
    } finally {
      setKeyBusy(false);
    }
  }

  async function onKeyFile(file) {
    setKey(null); setResult(null); setNeedPass(false); setPass(""); setKeyError("");
    try {
      const text = await readTextFile(file);
      setKeyFile({ name: file.name, text });
      await attemptKey(text, "", file.name);
    } catch (err) {
      setKeyError(err.message);
    }
  }

  async function useSessionKey() {
    setKeyFile({ name: "", text: "" });
    const ok = await attemptKey(JSON.stringify(material.privateJwk), "", "Pembuat Kunci (sesi ini)");
    if (ok) {
      setName((n) => n || material.identity.name);
      setEmail((e) => e || material.identity.email);
    }
  }

  async function handleSign() {
    setError(""); setNotice("");
    const v = validateIdentity({ name, email });
    setFieldErrors(v.errors);
    if (!doc) return setError("Pilih dokumen terlebih dahulu.");
    if (!key) return setError("Muat kunci privat terlebih dahulu.");
    if (!v.ok) return;

    setSigning(true);
    setResult(null);
    const states = {};
    try {
      const res = await signDocument({
        bytes: doc.bytes,
        documentName: doc.name,
        privateKey: key.privateKey,
        publicJwk: key.publicJwk,
        identity: v.identity,
        onStep: (k) => {
          const idx = STEPS.findIndex((s) => s.key === k);
          STEPS.forEach((s, i) => { if (i < idx) states[s.key] = "done"; });
          states[k] = "active";
          setStepState({ ...states });
        },
      });
      STEPS.forEach((s) => { states[s.key] = "done"; });
      setStepState({ ...states });
      setResult(res);
      if (sessionStorage.getItem("ds_access_token")) {
        recordActivity({ action: "DOC_SIGNED", document_name: doc.name, detail: "Dokumen ditandatangani di browser; isi dokumen tidak dikirim." }).catch(() => {});
      }
    } catch (err) {
      const active = STEPS.find((s) => states[s.key] === "active");
      if (active) states[active.key] = "error";
      setStepState({ ...states });
      setError(`Gagal menandatangani: ${err.message}`);
    } finally {
      setSigning(false);
    }
  }

  function handleReset() {
    setDoc(null); setDocError(""); setKey(null); setKeyError(""); setKeyFile({ name: "", text: "" });
    setNeedPass(false); setPass(""); setName(""); setEmail(""); setFieldErrors({});
    setStepState({}); setResult(null); setError(""); setNotice("");
  }

  function downloadSignature() {
    downloadText(`${result.document.document_name}.signature.json`, JSON.stringify(result.document, null, 2));
    setNotice("Berkas signature diunduh. Kirim bersama dokumen asli kepada penerima.");
  }

  async function downloadPublicKey(kind) {
    const slug = fileSlug(result.document.signer_identity.name);
    const jwk = result.document.public_key;
    if (kind === "jwk") downloadText(`${slug}.public.jwk`, JSON.stringify(jwk, null, 2));
    else downloadText(`${slug}.public.pem`, await publicJwkToPem(jwk), "application/x-pem-file");
    setNotice("Kunci publik diunduh. Penerima memakainya untuk verifikasi.");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className={card}>
        <h2 className="text-xl font-semibold">Tanda Tangan Dokumen (Alice)</h2>
        <p className="mt-1 text-sm text-slate-600">
          Dokumen dibaca dan di-hash dengan SHA-256 di browser, lalu ditandatangani dengan ECDSA P-256 memakai
          kunci privat Anda. Dokumen dan kunci privat tidak dikirim ke server. Dokumen tidak diubah selama proses.
        </p>
      </section>

      <section className={card}>
        <h3 className="text-base font-semibold">1. Pilih dokumen</h3>
        <div className="mt-3">
          <FileDropzone
            label="Klik atau seret dokumen ke sini"
            hint={`PDF, DOCX, TXT, atau gambar. Maksimal ${formatBytes(MAX_DOCUMENT_BYTES)}.`}
            accept={ALLOWED_DOCUMENT_ACCEPT}
            onFile={onDocument}
            fileName={doc ? `${doc.name} (${formatBytes(doc.size)})` : ""}
          />
        </div>
        {docError && <p role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{docError}</p>}
        {doc && (
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-slate-500">SHA-256 (hex)</dt>
              <dd className="break-all font-mono text-xs">{doc.hashHex}</dd>
            </div>
            <div>
              <dt className="text-slate-500">SHA-256 (Base64)</dt>
              <dd className="break-all font-mono text-xs">{doc.hashBase64}</dd>
            </div>
          </dl>
        )}
      </section>

      <section className={card}>
        <h3 className="text-base font-semibold">2. Muat kunci privat</h3>
        <div className="mt-3 space-y-3">
          {material ? (
            <button type="button" className={btn} onClick={useSessionKey} disabled={keyBusy}>
              Gunakan kunci dari Pembuat Kunci ({material.identity.name})
            </button>
          ) : (
            <p className="text-sm text-slate-600">
              Belum punya kunci? Buat di halaman{" "}
              <Link to="/kunci" className="text-indigo-600 underline">Pembuat Kunci</Link>.
            </p>
          )}
          <FileDropzone
            label="Atau unggah berkas kunci privat"
            hint="Format .jwk, .pem, atau .enc.json (dengan passphrase)."
            accept=".jwk,.json,.pem"
            onFile={onKeyFile}
            fileName={keyFile.name}
          />
          {needPass && (
            <div className="flex flex-wrap items-end gap-2">
              <label className="flex-1 text-sm">
                <span className="mb-1 block text-slate-700">Passphrase untuk {keyFile.name}</span>
                <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="off" className="w-full rounded-md border border-slate-300 px-3 py-2" />
              </label>
              <button type="button" disabled={keyBusy || !pass} onClick={() => attemptKey(keyFile.text, pass, keyFile.name)} className="rounded-md bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-50">
                {keyBusy ? "Membuka..." : "Buka"}
              </button>
            </div>
          )}
          {keyError && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{keyError}</p>}
          {key && (
            <div className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">
              <p className="font-medium">Kunci privat dimuat dari: {key.source}</p>
              <p className="mt-1 break-all font-mono text-xs">Fingerprint: {formatFingerprint(key.fingerprint)}</p>
              <p className="mt-1 text-xs">Kunci hanya berada di memori halaman ini dan tidak ditampilkan.</p>
            </div>
          )}
        </div>
      </section>

      <section className={card}>
        <h3 className="text-base font-semibold">3. Identitas penandatangan</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block text-slate-700">Nama *</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className="w-full rounded-md border border-slate-300 px-3 py-2" aria-invalid={!!fieldErrors.name} />
            {fieldErrors.name && <span className="mt-1 block text-xs text-red-600">{fieldErrors.name}</span>}
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-slate-700">Email (opsional)</span>
            <input value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} className="w-full rounded-md border border-slate-300 px-3 py-2" aria-invalid={!!fieldErrors.email} />
            {fieldErrors.email && <span className="mt-1 block text-xs text-red-600">{fieldErrors.email}</span>}
          </label>
        </div>
      </section>

      <section className={card}>
        <h3 className="text-base font-semibold">4. Tandatangani</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={handleSign} disabled={signing} className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {signing ? "Memproses..." : "Sign Document"}
          </button>
          <button type="button" onClick={handleReset} disabled={signing} className={btn}>Reset</button>
        </div>
        {Object.keys(stepState).length > 0 && (
          <div className="mt-4"><ProgressSteps steps={STEPS} state={stepState} /></div>
        )}
        {error && <p role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </section>

      {result && (
        <section className="space-y-4 rounded-lg border border-emerald-200 bg-white p-4 sm:p-5">
          <h3 className="text-base font-semibold text-emerald-700">Dokumen berhasil ditandatangani</h3>
          <dl className="grid gap-x-6 gap-y-3 text-sm">
            <div><dt className="text-slate-500">Dokumen</dt><dd>{result.document.document_name}</dd></div>
            <div><dt className="text-slate-500">SHA-256 (hex)</dt><dd className="break-all font-mono text-xs">{result.hashHex}</dd></div>
            <div><dt className="text-slate-500">Signature r (hex, 32 byte)</dt><dd className="break-all font-mono text-xs">{result.r}</dd></div>
            <div><dt className="text-slate-500">Signature s (hex, 32 byte)</dt><dd className="break-all font-mono text-xs">{result.s}</dd></div>
            <div><dt className="text-slate-500">Algoritma</dt><dd>SHA-256 + ECDSA, kurva P-256</dd></div>
            <div><dt className="text-slate-500">Fingerprint kunci publik</dt><dd className="break-all font-mono text-xs">{formatFingerprint(result.fingerprint)}</dd></div>
            <div><dt className="text-slate-500">Waktu (jam perangkat penandatangan)</dt><dd>{new Date(result.timestamp).toLocaleString("id-ID")}</dd></div>
          </dl>
          <p className="rounded-md bg-amber-50 p-3 text-xs text-amber-800">
            Catatan: tanda tangan dibuat atas isi dokumen. Timestamp dan identitas pada berkas JSON tidak dilindungi
            tanda tangan dan hanya keterangan tambahan. Kunci publik di dalam JSON bukan bukti identitas: penerima
            harus memperoleh kunci publik dari sumber tepercaya.
          </p>
          <KeyBox label="Isi berkas signature (JSON)" value={JSON.stringify(result.document, null, 2)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="rounded-md bg-emerald-600 px-3 py-2 text-sm text-white hover:bg-emerald-700" onClick={downloadSignature}>Download Signature</button>
            <button type="button" className={btn} onClick={() => downloadPublicKey("jwk")}>Download Public Key (JWK)</button>
            <button type="button" className={btn} onClick={() => downloadPublicKey("pem")}>Download Public Key (PEM)</button>
          </div>
          {notice && <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
        </section>
      )}
    </div>
  );
}
