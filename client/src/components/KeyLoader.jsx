import { useState } from "react";
import { loadPrivateKey } from "../crypto/keys.js";
import { formatFingerprint } from "../crypto/encoding.js";
import { readTextFile } from "../services/files.js";

// Menguji bahwa berkas kunci privat yang diunduh dapat dimuat kembali.
// Kunci privat tidak ditampilkan dan tidak disimpan setelah pengecekan.
export default function KeyLoader({ currentFingerprint }) {
  const [fileName, setFileName] = useState("");
  const [text, setText] = useState("");
  const [needPass, setNeedPass] = useState(false);
  const [pass, setPass] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function attempt(t, p) {
    setBusy(true);
    setError("");
    try {
      const r = await loadPrivateKey(t, p);
      setResult({ fingerprint: r.fingerprint });
      setNeedPass(false);
      setText("");
      setPass("");
    } catch (err) {
      setResult(null);
      if (err.code === "NEEDS_PASSPHRASE") setNeedPass(true);
      else {
        setError(err.message);
        if (err.code !== "WRONG_PASSPHRASE") setNeedPass(false);
      }
    } finally {
      setBusy(false);
    }
  }

  async function onFile(e) {
    const file = e.target.files?.[0];
    setResult(null);
    setError("");
    setNeedPass(false);
    setPass("");
    if (!file) return;
    try {
      const t = await readTextFile(file);
      setFileName(file.name);
      setText(t);
      await attempt(t, "");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
      <h3 className="text-base font-semibold">Uji Muat Ulang Kunci Privat</h3>
      <p className="mt-1 text-sm text-slate-600">
        Pilih berkas kunci privat yang sudah diunduh (.jwk, .pem, atau .enc.json) untuk memastikan berkas dapat
        dibaca. Pemeriksaan berjalan di browser Anda dan kunci tidak dikirim ke mana pun.
      </p>
      <input
        type="file"
        accept=".jwk,.json,.pem"
        onChange={onFile}
        className="mt-3 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm hover:file:bg-slate-200"
      />

      {needPass && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="flex-1 text-sm">
            <span className="mb-1 block text-slate-700">Passphrase untuk {fileName}</span>
            <input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              autoComplete="off"
              className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <button
            type="button"
            disabled={busy || !pass}
            onClick={() => attempt(text, pass)}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy ? "Membuka..." : "Buka"}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {result && (
        <div className="mt-3 space-y-2 rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">
          <p className="font-medium">Berkas valid dan pasangan kunci konsisten.</p>
          <p className="break-all font-mono text-xs">Fingerprint: {formatFingerprint(result.fingerprint)}</p>
          {currentFingerprint && (
            <p>
              {result.fingerprint === currentFingerprint
                ? "Sama dengan kunci yang baru dibuat di halaman ini."
                : "Berbeda dari kunci yang baru dibuat di halaman ini."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
