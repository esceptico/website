'use client';

type View = 'latency' | 'synthesis' | 'prompts';

const LATENCY_ROWS = [
  {
    label: 'Fresh remote request + 4 s re-encode',
    tag: 'early baseline',
    total: 486,
    parts: [
      { name: 'Audio encoder', ms: 29, cls: 'bg-sky-500/80' },
      { name: 'LLM step', ms: 97, cls: 'bg-[var(--accent)]' },
      { name: 'Network + RPC', ms: 360, cls: 'bg-[var(--theme-text-muted)]/35' },
    ],
    note: 'Remote scheduling overhead on every tick caused spikes up to 3 s.',
  },
  {
    label: 'Persistent WebSocket + audio cache',
    tag: 'stateful',
    total: 218,
    parts: [
      { name: 'Audio encoder', ms: 21, cls: 'bg-sky-500/80' },
      { name: 'LLM step', ms: 45, cls: 'bg-[var(--accent)]' },
      { name: 'Network', ms: 152, cls: 'bg-[var(--theme-text-muted)]/35' },
    ],
    note: 'Dropped per-tick GPU work in half; most remaining time is network travel.',
  },
  {
    label: 'Aligned 400 ms chunks + token streaming',
    tag: 'first token',
    total: 131,
    parts: [
      { name: 'Audio encoder', ms: 21, cls: 'bg-sky-500/80' },
      { name: 'LLM step', ms: 42, cls: 'bg-[var(--accent)]' },
      { name: 'Network', ms: 68, cls: 'bg-[var(--theme-text-muted)]/35' },
    ],
    note: 'Streaming the first token feels much faster than waiting for the full line.',
  },
];

const PROMPT_ROWS = [
  { caseName: 'Fixed prompt prefix (before r5)', result: 'Stayed silent on a casual brainstorm (overfit to one wording)', ok: false },
  { caseName: 'Rephrased proactive prompt', result: 'Started background interview prep on the same audio', ok: true },
  { caseName: 'Unseen live translation rule', result: 'Translated spoken phrases to Spanish with zero tool calls', ok: true },
  { caseName: 'Spoken rule ("say bingo on fruit")', result: 'Triggered "say: Bingo!" on each fruit mentioned in speech', ok: true },
  { caseName: 'Stay-quiet / ignore rules', result: 'Stayed completely silent across all negative test clips', ok: true },
  { caseName: 'Real human audio (headphones)', result: 'Started search mid-speech, then patched price limit with update', ok: true },
  { caseName: 'Stock Gemma 4 (no LoRA)', result: 'Emitted broken tokens on every 400 ms slice', ok: false },
];

export function EvolutionBench({ view = 'latency' }: { view?: View }) {
  return (
    <figure className="figure-plate my-6 overflow-hidden">
      <div className="p-4 sm:p-5">
        {view === 'latency' && (
          <div className="space-y-4">
            {LATENCY_ROWS.map((row) => (
              <div key={row.label} className="space-y-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--theme-text-primary)]">
                    {row.label}{' '}
                    <span className="font-mono text-[11px] text-[var(--theme-text-muted)]">({row.tag})</span>
                  </span>
                  <span className="font-mono font-medium text-[var(--theme-text-primary)] tabular-nums">
                    {row.total} ms
                  </span>
                </div>
                <div className="h-6 rounded-md bg-[var(--theme-text-primary)]/[0.04] overflow-hidden flex">
                  {row.parts.map((p) => (
                    <div
                      key={p.name}
                      style={{ width: `${(p.ms / 500) * 100}%` }}
                      title={`${p.name}: ${p.ms} ms`}
                      className={`${p.cls} h-full flex items-center justify-center font-mono text-[11px] text-white/95 overflow-hidden whitespace-nowrap px-1`}
                    >
                      {p.ms >= 35 ? `${p.ms}` : ''}
                    </div>
                  ))}
                </div>
                <div className="font-mono text-[11px] text-[var(--theme-text-muted)]">{row.note}</div>
              </div>
            ))}
            <div className="flex flex-wrap gap-4 pt-1 font-mono text-[11px] text-[var(--theme-text-muted)]">
              <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-sky-500/80 inline-block" />Audio encoder</span>
              <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-[var(--accent)] inline-block" />LLM step</span>
              <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-[var(--theme-text-muted)]/35 inline-block" />Network</span>
            </div>
          </div>
        )}

        {view === 'synthesis' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
            <div className="space-y-2.5">
              <div className="font-mono text-[11px] text-[var(--theme-text-muted)]">
                Before (r3), copied tool text verbatim
              </div>
              <div className="font-mono text-[11px] leading-relaxed text-[var(--theme-text-muted)]">
                [result t1] Top result: Merrell Moab 3 Mid Waterproof hiking boots, $139.99, in stock at REI, rated 4.6/5 from 2,814 reviews.
              </div>
              <div className="text-xs leading-relaxed text-[var(--theme-text-secondary)] border-t border-[var(--theme-border)]/60 pt-2.5">
                say t1: Top result: Merrell Moab 3 Mid Waterproof hiking boots, $139.99, in stock at REI, rated 4.6/5 from 2,814 reviews.
              </div>
            </div>
            <div className="space-y-2.5">
              <div className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                After (r4 to r6), short spoken summary
              </div>
              <div className="font-mono text-[11px] leading-relaxed text-[var(--theme-text-muted)]">
                [result t2] hits=4 | 1BR Gresham Edge ($680/mo, Rent.com, in-unit W/D); 1BR St Johns ($749/mo); 1BR Lents Apt ($775/mo); bike Gresham Edge to Fifth St coffee=24min; bike St Johns=35min
              </div>
              <div className="text-xs leading-relaxed text-[var(--theme-text-primary)] font-medium border-t border-[var(--theme-border)]/60 pt-2.5">
                say t2: Gresham Edge is cheapest at $680, and it bikes to the Fifth Street coffee in about 24 minutes.
              </div>
            </div>
          </div>
        )}

        {view === 'prompts' && (
          <div className="divide-y divide-[var(--theme-border)]/60">
            {PROMPT_ROWS.map((row) => (
              <div
                key={row.caseName}
                className="grid grid-cols-1 sm:grid-cols-[15rem_minmax(0,1fr)_3rem] gap-1 sm:gap-3 items-baseline py-2.5 first:pt-0 last:pb-0 text-xs"
              >
                <span className="font-mono text-[11px] text-[var(--theme-text-primary)]">{row.caseName}</span>
                <span className="font-mono text-[11px] text-[var(--theme-text-secondary)] break-words">{row.result}</span>
                <span
                  className={`font-mono text-[11px] sm:text-right ${
                    row.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--theme-text-muted)]'
                  }`}
                >
                  {row.ok ? 'pass' : 'fail'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </figure>
  );
}
