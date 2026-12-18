export default function Header({ onMenu }) {
  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
      <button
        type="button"
        onClick={onMenu}
        className="rounded-md border border-slate-300 px-3 py-1.5 text-sm lg:hidden"
        aria-label="Buka menu navigasi"
      >
        Menu
      </button>
      <h1 className="hidden text-sm font-medium text-slate-600 lg:block">
        Sistem Tanda Tangan Digital Dokumen
      </h1>
      <div className="text-right text-sm">
        <p className="font-medium">Tamu</p>
        <p className="text-xs text-slate-500">Belum masuk</p>
      </div>
    </header>
  );
}
