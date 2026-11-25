'use client';

// One selector style for every figure in the interaction post: clip, run,
// encoder mode and appendix tab all pick one option out of a few.
// Quiet text tabs; the chosen one is ink with an underline. Play stays the
// only filled control in a figure.
interface SegmentedProps<T extends string> {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  /** Visible label in front of the options. */
  label?: string;
  /** Name for assistive tech when there is no visible label. */
  ariaLabel?: string;
  /** Mono, smaller: for a second row under a primary selector. */
  mono?: boolean;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  ariaLabel,
  mono = false,
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel ?? label}
      className={`flex flex-wrap items-end gap-x-5 gap-y-1 ${mono ? 'font-mono text-xs' : 'text-sm'}`}
    >
      {label && <span className="font-mono text-[11px] text-[var(--theme-text-muted)] pb-1">{label}</span>}
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.id)}
            className={`pb-1 border-b-[1.5px] cursor-pointer transition-colors ${
              on
                ? 'font-medium text-[var(--theme-text-primary)] border-[var(--theme-text-primary)]'
                : 'text-[var(--theme-text-muted)] border-transparent hover:text-[var(--theme-text-primary)]'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
