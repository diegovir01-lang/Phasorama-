/** The Phasorama mark: three parallel slope segments under an arc (a slope field). */
export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" fill="none" stroke="currentColor" aria-hidden="true" className={className}>
      <path d="M5 30 L15 18 M17 30 L27 18 M29 30 L39 18" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M4 12 C14 4 30 4 40 12" strokeWidth="2" strokeLinecap="round" opacity=".55" />
    </svg>
  );
}
