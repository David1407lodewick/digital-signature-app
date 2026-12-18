const icon = { pending: "○", active: "◔", done: "✓", error: "✕" };
const color = {
  pending: "text-slate-400",
  active: "text-indigo-600",
  done: "text-emerald-600",
  error: "text-red-600",
};

export default function ProgressSteps({ steps, state }) {
  return (
    <ol className="space-y-1.5 text-sm" aria-live="polite">
      {steps.map((s) => {
        const st = state[s.key] || "pending";
        return (
          <li key={s.key} className={`flex items-center gap-2 ${color[st]}`}>
            <span className="w-4 text-center font-semibold">{icon[st]}</span>
            <span>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
