import { useState } from "react";
import {
  createKeyMaterial,
  buildPublicBundle,
  validateIdentity,
  fileSlug,
} from "../crypto/keys.js";
import { encryptPrivateJwk, MIN_PASSPHRASE_LENGTH } from "../crypto/protect.js";
import { formatFingerprint } from "../crypto/encoding.js";
import { downloadText } from "../services/download.js";
import KeyBox from "../components/KeyBox.jsx";
import KeyLoader from "../components/KeyLoader.jsx";
import { useKeySession } from "../context/KeySession.jsx";
import { publishPublicKey } from "../services/api.js";

const btn = "rounded-md border border-slate-300 px-3 py-2 text-sm hover:bg-slate-50 disabled:opacity-50";

export default function KeyGenerator() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | generating | done
  const { material, setMaterial, privateSaved, setPrivateSaved } = useKeySession();
  const [reveal, setReveal] = useState(false);
  const [protect, setProtect] = useState(false);
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [publishing, setPublishing] = useState(false);

  async function handleGenerate(e) {
    e.preventDefault();
    const v = validateIdentity({ name, email });
    setFieldErrors(v.errors);
    setError("");
    setNotice("");
    if (!v.ok) return;

    setStatus("generating");
    try {
      const m = await createKeyMaterial(v.identity);
      setMaterial(m);
      setReveal(false);
      setPrivateSaved(false);
      setStatus("done");
    } catch (err) {
      setError(`Gagal membuat kunci: ${err.message}`);
      setStatus("idle");
    }
  }

  function handleReset() {
    if (material && !privateSaved) {
      const ok = window.confirm(
        "Kunci privat belum diunduh. Jika dihapus dari memori, kunci tidak dapat dipulihkan. Lanjutkan?"
      );
      if (!ok) return;
    }
    setMaterial(null);
    setStatus("idle");
    setPass("");
    setPass2("");
    setProtect(false);
    setReveal(false);
    setNotice("");
    setError("");
  }

  const slug = material ? fileSlug(material.identity.name) : "kunci";

  async function downloadPrivate(format) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (format === "pem") {
        downloadText(`${slug}.private.pem`, material.privatePem, "application/x-pem-file");
      } else if (protect) {
        if (pass.length < MIN_PASSPHRASE_LENGTH) {
          throw new Error(`Passphrase minimal ${MIN_PASSPHRASE_LENGTH} karakter.`);
        }
        if (pass !== pass2) throw new Error("Konfirmasi passphrase tidak sama.");
        const env = await encryptPrivateJwk(material.privateJwk, pass);
        downloadText(`${slug}.private.enc.json`, JSON.stringify(env, null, 2));
      } else {
        downloadText(`${slug}.private.jwk`, JSON.stringify(material.privateJwk, null, 2));
      }
      setPrivateSaved(true);
      setNotice("Kunci privat telah diunduh. Simpan di tempat aman dan jangan bagikan kepada siapa pun.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function publishKey() {
    setError(""); setNotice(""); setPublishing(true);
    try {
      const result = await publishPublicKey({ label: `${material.identity.name} - ECDSA P-256`, publicJwk: material.publicJwk });
      setNotice(`Public key berhasil dipublikasikan. Fingerprint: ${result.key.fingerprint}`);
    } catch (err) { setError(err.message); } finally { setPublishing(false); }
  }

  function downloadPublic(kind) {
    setError("");
    if (kind === "jwk") {
      downloadText(`${slug}.public.jwk`, JSON.stringify(material.publicJwk, null, 2));
    } else if (kind === "pem") {
      downloadText(`${slug}.public.pem`, material.publicPem, "application/x-pem-file");
    } else {
      downloadText(`${slug}.public.json`, JSON.stringify(buildPublicBundle(material), null, 2));
    }
    setNotice("Kunci publik diunduh. Berkas ini aman untuk dibagikan.");
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
        <h2 className="text-xl font-semibold">Pembuat Kunci ECDSA</h2>
        <p className="mt-1 text-sm text-slate-600">
          Membuat pasangan kunci ECDSA pada kurva NIST P-256 (secp256r1) langsung di browser Anda dengan Web
          Crypto API. Kunci privat tidak pernah dikirim ke server.
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
        <h3 className="text-base font-semibold">1. Identitas pemilik kunci</h3>
        <form onSubmit={handleGenerate} noValidate className="mt-3 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            <span className="mb-1 block text-slate-700">Nama *</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              placeholder="Contoh: Alice"
              className="w-full rounded-md border border-slate-300 px-3 py-2"
              aria-invalid={!!fieldErrors.name}
            />
            {fieldErrors.name && <span className="mt-1 block text-xs text-red-600">{fieldErrors.name}</span>}
          </label>
          <label className="text-sm">
            <span className="mb-1 block text-slate-700">Email (opsional)</span>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={254}
              placeholder="alice@example.com"
              className="w-full rounded-md border border-slate-300 px-3 py-2"
              aria-invalid={!!fieldErrors.email}
            />
            {fieldErrors.email && <span className="mt-1 block text-xs text-red-600">{fieldErrors.email}</span>}
          </label>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={status === "generating"}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {status === "generating" ? "Membuat kunci..." : material ? "Buat Ulang Pasangan Kunci" : "Buat Pasangan Kunci"}
            </button>
            <p className="mt-2 text-xs text-slate-500">
              Identitas ini hanya label. Tanda tangan digital tidak membuktikan identitas hukum tanpa sertifikasi
              tambahan.
            </p>
          </div>
        </form>
      </section>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rounded-md bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {material && (
        <>
          <section className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
            <h3 className="text-base font-semibold">2. Informasi kunci</h3>
            <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Pemilik</dt><dd>{material.identity.name}{material.identity.email && ` (${material.identity.email})`}</dd></div>
              <div><dt className="text-slate-500">Algoritma / kurva</dt><dd>ECDSA / P-256 (secp256r1)</dd></div>
              <div><dt className="text-slate-500">Dibuat</dt><dd>{new Date(material.createdAt).toLocaleString("id-ID")}</dd></div>
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Fingerprint (SHA-256 dari kunci publik)</dt>
                <dd className="break-all font-mono text-xs">{formatFingerprint(material.fingerprint)}</dd>
              </div>
            </dl>
          </section>

          <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
            <h3 className="text-base font-semibold">3. Kunci publik (boleh dibagikan)</h3>
            <KeyBox label="Public key (JWK)" value={JSON.stringify(material.publicJwk, null, 2)} />
            <KeyBox label="Public key (PEM, SPKI)" value={material.publicPem} />
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => downloadPublic("jwk")}>Unduh Public Key (JWK)</button>
              <button type="button" className={btn} onClick={() => downloadPublic("pem")}>Unduh Public Key (PEM)</button>
              <button type="button" className={btn} onClick={() => downloadPublic("bundle")}>Unduh Public Key + Identitas (JSON)</button>
              <button type="button" className={btn} onClick={publishKey} disabled={publishing}>
                {publishing ? "Mempublikasikan..." : "Publikasikan ke Direktori"}
              </button>
            </div>
          </section>

          <section className="space-y-4 rounded-lg border border-red-200 bg-white p-4 sm:p-5">
            <h3 className="text-base font-semibold text-red-700">4. Kunci privat (RAHASIA)</h3>
            <div className="rounded-md bg-red-50 p-3 text-sm text-red-800">
              <p className="font-medium">Jaga kerahasiaan kunci privat.</p>
              <ul className="mt-1 list-disc pl-5">
                <li>Siapa pun yang memilikinya dapat membuat tanda tangan atas nama Anda.</li>
                <li>Kunci ini hanya ada di memori halaman ini. Menutup atau memuat ulang halaman akan menghapusnya.</li>
                <li>Unduh dan simpan di tempat aman. Aplikasi tidak menyimpan salinannya dan tidak dapat memulihkannya.</li>
                <li>Jangan unggah ke repositori Git, email, atau layanan obrolan.</li>
              </ul>
            </div>

            <KeyBox
              label="Private key (JWK)"
              value={JSON.stringify(material.privateJwk, null, 2)}
              masked
              revealed={reveal}
              onToggle={() => setReveal((r) => !r)}
            />

            <div className="rounded-md border border-slate-200 p-3">
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" checked={protect} onChange={(e) => setProtect(e.target.checked)} />
                Lindungi berkas kunci privat dengan passphrase (disarankan)
              </label>
              {protect && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-700">Passphrase (min. {MIN_PASSPHRASE_LENGTH} karakter)</span>
                    <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" className="w-full rounded-md border border-slate-300 px-3 py-2" />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-slate-700">Ulangi passphrase</span>
                    <input type="password" value={pass2} onChange={(e) => setPass2(e.target.value)} autoComplete="new-password" className="w-full rounded-md border border-slate-300 px-3 py-2" />
                  </label>
                  <p className="text-xs text-slate-500 sm:col-span-2">
                    Dienkripsi di browser dengan PBKDF2-SHA256 dan AES-256-GCM. Passphrase yang hilang tidak dapat
                    dipulihkan. Format PEM tidak mendukung passphrase, jadi hanya unduhan JWK yang tersedia.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy} onClick={() => downloadPrivate("jwk")} className="rounded-md bg-red-600 px-3 py-2 text-sm text-white hover:bg-red-700 disabled:opacity-50">
                {busy ? "Memproses..." : protect ? "Unduh Private Key (JWK, terenkripsi)" : "Unduh Private Key (JWK)"}
              </button>
              {!protect && (
                <button type="button" disabled={busy} onClick={() => downloadPrivate("pem")} className="rounded-md bg-red-600 px-3 py-2 text-sm text-white hover:bg-red-700 disabled:opacity-50">
                  Unduh Private Key (PEM)
                </button>
              )}
              <button type="button" onClick={handleReset} className={btn}>
                Hapus Kunci dari Memori
              </button>
            </div>
          </section>
        </>
      )}

      <KeyLoader currentFingerprint={material?.fingerprint} />
    </div>
  );
}
