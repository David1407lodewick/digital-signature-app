import { useState } from "react";

export default function FileDropzone({ label, hint, accept, onFile, fileName }) {
  const [drag, setDrag] = useState(false);
  return (
    <label
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
      className={`block cursor-pointer rounded-lg border-2 border-dashed p-4 text-center text-sm transition ${
        drag ? "border-indigo-500 bg-indigo-50" : "border-slate-300 hover:border-indigo-400"
      }`}
    >
      <input
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
      <span className="font-medium text-slate-700">{fileName || label}</span>
      <span className="mt-1 block text-xs text-slate-500">{hint}</span>
    </label>
  );
}
