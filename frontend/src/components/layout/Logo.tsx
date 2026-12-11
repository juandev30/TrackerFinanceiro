export function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 items-center justify-center rounded-xl bg-accent text-on-accent" aria-hidden>
        <svg viewBox="0 0 32 32" className="size-5">
          <path d="M8 21.5l5.5-5.5 4 3 6.5-8.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="text-base font-bold tracking-tight text-fg">FinTrack</span>
    </div>
  )
}
