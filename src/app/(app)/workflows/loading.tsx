export default function Loading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="page-header">
        <div className="h-7 w-32 rounded bg-[var(--surface-hover)]" />
        <div className="h-9 w-32 rounded bg-[var(--surface-hover)]" />
      </div>
      <div className="flex gap-4 border-b border-[var(--border)] pb-2">
        <div className="h-6 w-24 rounded bg-[var(--surface-hover)]" />
        <div className="h-6 w-16 rounded bg-[var(--surface-hover)]" />
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-40 rounded-xl bg-[var(--surface-hover)]" />
        ))}
      </div>
    </div>
  );
}
