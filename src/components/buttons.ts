// Shared button styles.

const base =
  "pointer-events-auto px-6 py-2.5 text-xs font-normal uppercase tracking-[0.25em] shadow-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50";

export const primaryButton = `${base} border border-brand bg-brand text-ink hover:bg-brand-hover`;
export const secondaryButton = `${base} border border-paper/40 bg-ink/90 text-paper hover:border-paper hover:bg-ink`;
