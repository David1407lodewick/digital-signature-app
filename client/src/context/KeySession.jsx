import { createContext, useContext, useMemo, useState } from "react";

// Menyimpan kunci yang baru dibuat HANYA di memori halaman (bukan localStorage/server),
// agar tetap ada saat berpindah menu. Hilang jika halaman dimuat ulang.
const Ctx = createContext(null);

export function KeySessionProvider({ children }) {
  const [material, setMaterial] = useState(null);
  const [privateSaved, setPrivateSaved] = useState(false);
  const value = useMemo(
    () => ({ material, setMaterial, privateSaved, setPrivateSaved }),
    [material, privateSaved]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useKeySession() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useKeySession harus dipakai di dalam KeySessionProvider.");
  return v;
}
