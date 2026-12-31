export default function Loading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="page-header">
        <div className="h-7 w-32 rounded bg-[var(--surface-hover)]" />
        <div className="h-9 w-32 rounded bg-[var(--surface-hover)]" />
      </div>
      <div className="flex gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-7 w-24 rounded-full bg-[var(--surface-hover)]" />
        ))}
      </div>
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-20 rounded-xl bg-[var(--surface-hover)]" />
        ))}
      </div>
    </div>
  );
}
