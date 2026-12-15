export function Logo({ className = "" }: { className?: string }) {
  // Plain mark: a cold-room door with a single bolt cut-out. No gradients.
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect x="3" y="3" width="26" height="26" rx="3" className="fill-primary" />
      <path d="M17.5 8l-6 9h4.5l-1.5 7 6.5-10H16.5z" className="fill-primary-foreground" />
    </svg>
  );
}
