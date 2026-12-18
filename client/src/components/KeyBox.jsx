import { useState } from "react";

export default function KeyBox({ label, value, masked = false, revealed = false, onToggle }) {
  const [copyState, setCopyState] = useState("");
  const hidden = masked && !revealed;

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopyState("Tersalin");
    } catch {
      setCopyState("Gagal menyalin");
    }
    setTimeout(() => setCopyState(""), 1500);
  }

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-700">{label}</p>
        <div className="flex items-center gap-2 text-xs">
          {copyState && <span className="text-slate-500">{copyState}</span>}
          {masked && (
            <button type="button" onClick={onToggle} className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50">
              {revealed ? "Sembunyikan" : "Tampilkan"}
            </button>
          )}
          <button
            type="button"
            onClick={copy}
            disabled={hidden}
            className="rounded border border-slate-300 px-2 py-1 hover:bg-slate-50 disabled:opacity-40"
          >
            Salin
          </button>
        </div>
      </div>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md bg-slate-900 p-3 font-mono text-xs text-slate-100">
        {hidden ? "••••••••  Tersembunyi. Klik “Tampilkan” untuk melihat." : value}
      </pre>
    </div>
  );
}
