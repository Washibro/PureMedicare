export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-6"
    >
      <span className="sr-only">Loading dashboard</span>

      <div className="space-y-2">
        <div className="h-7 w-40 rounded-[0.375rem] border border-dash-line bg-surface" />
        <div className="h-3 w-24 rounded-[0.25rem] bg-dash-line/60" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[1, 2, 3, 4].map((slot) => (
          <div
            key={slot}
            className="h-24 rounded-[var(--card-radius)] border border-dash-line bg-surface p-5"
          >
            <div className="h-3 w-20 rounded-[0.25rem] bg-dash-line/70" />
            <div className="mt-4 h-6 w-16 rounded-[0.25rem] bg-dash-line/50" />
          </div>
        ))}
      </div>

      <div className="rounded-[var(--card-radius)] border border-dash-line bg-surface p-5">
        <div className="mb-4 h-4 w-32 rounded-[0.25rem] bg-dash-line/70" />
        <div className="space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div
              key={row}
              className="h-10 w-full rounded-[0.375rem] bg-dash-bg"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
