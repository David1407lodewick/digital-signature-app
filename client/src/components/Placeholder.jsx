export default function Placeholder({ title, tahap }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">
        Halaman ini akan diimplementasikan pada {tahap}.
      </p>
    </section>
  );
}
