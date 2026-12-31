export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="page-header">
        <div className="h-7 w-56 rounded bg-[var(--surface-hover)]" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 rounded-xl bg-[var(--surface-hover)]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 h-64 rounded-xl bg-[var(--surface-hover)]" />
        <div className="space-y-4">
          <div className="h-40 rounded-xl bg-[var(--surface-hover)]" />
          <div className="h-40 rounded-xl bg-[var(--surface-hover)]" />
        </div>
      </div>
    </div>
  );
}
