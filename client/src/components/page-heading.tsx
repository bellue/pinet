export function PageHeading({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold text-zinc-950">{title}</h1>
        <p className="mt-1 text-sm text-zinc-500">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function SectionHeading({ title, meta, action }: { title: string; meta?: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between border-b border-zinc-200 px-4">
      <div className="flex min-w-0 items-baseline gap-2">
        <h2 className="truncate text-sm font-bold text-zinc-900">{title}</h2>
        {meta && <span className="hidden text-xs text-zinc-400 sm:inline">{meta}</span>}
      </div>
      {action}
    </div>
  );
}
