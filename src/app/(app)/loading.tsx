export default function Loading() {
  return (
    <div className="page-container animate-pulse">
      <div className="page-header">
        <div className="h-7 w-40 rounded bg-[var(--surface-hover)]" />
        <div className="h-9 w-28 rounded bg-[var(--surface-hover)]" />
      </div>
      <div className="flex flex-col gap-3 mt-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-14 rounded-lg bg-[var(--surface-hover)]" />
        ))}
      </div>
    </div>
  );
}
