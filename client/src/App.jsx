import { Routes, Route } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import Placeholder from "./components/Placeholder.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import KeyGenerator from "./pages/KeyGenerator.jsx";
import SignDocument from "./pages/SignDocument.jsx";
import VerifyDocument from "./pages/VerifyDocument.jsx";
import Inspection from "./pages/Inspection.jsx";
import Account from "./pages/Account.jsx";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="kunci" element={<KeyGenerator />} />
        <Route path="tanda-tangan" element={<SignDocument />} />
        <Route path="verifikasi" element={<VerifyDocument />} />
        <Route path="inspeksi" element={<Inspection />} />
        <Route path="akun" element={<Account />} />
        <Route path="*" element={<Placeholder title="Halaman tidak ditemukan" tahap="-" />} />
      </Route>
    </Routes>
  );
}
