export function Logo({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" className="fill-secondary" />
      <path d="M32 10v44M13 21l38 22M51 21L13 43" className="stroke-primary" strokeWidth="5" strokeLinecap="round" />
      <path d="M36 22l-8 11h8l-8 11" className="stroke-warning" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
