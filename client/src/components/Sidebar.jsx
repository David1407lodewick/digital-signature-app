import { NavLink } from "react-router-dom";

const menu = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/kunci", label: "Pembuat Kunci" },
  { to: "/tanda-tangan", label: "Tanda Tangan" },
  { to: "/verifikasi", label: "Verifikasi" },
  { to: "/inspeksi", label: "Inspeksi Kriptografi" },
  { to: "/akun", label: "Akun / Direktori Kunci" },
];

export default function Sidebar({ open, onClose }) {
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-64 transform bg-slate-900 text-slate-100 transition-transform lg:static lg:translate-x-0 ${
        open ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      <div className="border-b border-slate-700 px-5 py-4">
        <p className="text-lg font-semibold">TTD Digital</p>
        <p className="text-xs text-slate-400">SHA-256 + ECDSA (P-256)</p>
      </div>
      <nav className="space-y-1 p-3">
        {menu.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClose}
            className={({ isActive }) =>
              `block rounded-md px-3 py-2 text-sm ${
                isActive ? "bg-indigo-600 text-white" : "text-slate-300 hover:bg-slate-800"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
