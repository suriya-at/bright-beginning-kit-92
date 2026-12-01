export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="8" className="fill-primary" />
      <path d="M9 17.5 16 8l7 9.5h-4.5V24h-5v-6.5Z" className="fill-primary-foreground" />
    </svg>
  );
}
