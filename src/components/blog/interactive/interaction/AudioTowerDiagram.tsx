// Static figure for the stateful audio cache section. It has one job: show
// that Gemma 4 needs two caches (the audio encoder's and the LLM's) where a
// direct-audio model needs one. No modes and no controls, so the reader sees
// both designs at once.
//
// Each column is one 0.4 s tick. Per row, a cell is the slice being processed
// (now), state a cache holds (kept), or nothing. Facts behind the picture:
// the LLM KV cache holds every past tick of its 60 s window; each conformer
// layer holds 11 frames, about 440 ms, so one tick and a sliver of the one
// before; the conv front end holds two edge frames.

const COLS = 8;
const NOW = 5;

type Row = 'llm' | 'layer' | 'conv' | 'embedding' | 'audio';
type Cell = 'now' | 'kept' | 'sliver' | 'empty' | 'heard' | 'incoming' | 'future';

function cellOf(row: Row, i: number): Cell {
  if (row === 'audio') return i < NOW ? 'heard' : i === NOW ? 'incoming' : 'future';
  if (i === NOW) return 'now';
  if (row === 'llm') return i < NOW ? 'kept' : 'empty';
  if (row === 'layer') return i === NOW - 1 ? 'kept' : i === NOW - 2 ? 'sliver' : 'empty';
  if (row === 'conv') return i === NOW - 1 ? 'sliver' : 'empty';
  return 'empty';
}

const KEPT = 'color-mix(in oklab, var(--accent) 36%, transparent)';

const CELL_CLASS: Record<Cell, string> = {
  now: 'bg-[var(--accent)]',
  kept: 'border border-[var(--accent)]/45',
  sliver: 'border border-[var(--theme-text-muted)]/30',
  empty: 'border border-[var(--theme-text-muted)]/30',
  heard: 'bg-[var(--theme-text-muted)]/20',
  incoming: 'border-[1.5px] border-[var(--accent)]',
  future: 'border border-dashed border-[var(--theme-text-muted)]/30',
};

function Cells({ row, label }: { row: Row; label: string }) {
  return (
    <div className="grid grid-cols-[5rem_repeat(8,minmax(0,1fr))] sm:grid-cols-[5.5rem_repeat(8,minmax(0,1fr))] items-center gap-1 sm:gap-1.5">
      <span className="whitespace-nowrap font-mono text-[11px] text-[var(--theme-text-muted)]">{label}</span>
      {Array.from({ length: COLS }, (_, i) => {
        const cell = cellOf(row, i);
        return (
          <i
            key={i}
            className={`block h-[22px] rounded ${CELL_CLASS[cell]}`}
            style={
              cell === 'kept'
                ? { background: KEPT }
                : cell === 'sliver'
                  ? { boxShadow: `inset -6px 0 0 ${KEPT}` }
                  : undefined
            }
          />
        );
      })}
    </div>
  );
}

function Cache({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-subtle)] p-2.5">
      <div className="font-mono text-[11px] font-medium text-[var(--accent)]">{name}</div>
      {children}
    </div>
  );
}

// Rows outside a cache box get the box's inset, so columns line up.
const OUTSIDE = 'px-[11px]';

export function AudioTowerDiagram() {
  return (
    <figure
      className="figure-plate my-8 overflow-hidden"
      role="img"
      aria-label="Gemma 4 keeps two caches: the LLM KV cache over 60 seconds, and a 1.2 MB audio encoder cache where each of the 12 layers holds about one 0.4 second tick. A direct audio model keeps one cache, the LLM KV cache, because its embedding layer holds no state."
    >
      <div className="p-4 sm:p-6 space-y-7">
        <div className="space-y-2.5">
          <div className="text-sm font-medium text-[var(--theme-text-primary)]">Gemma 4, two caches</div>
          <Cache name="KV cache, 60 s">
            <Cells row="llm" label="LLM" />
          </Cache>
          <Cache name="Audio encoder cache, 1.2 MB">
            <Cells row="layer" label="layer 12" />
            <Cells row="layer" label="layer 6" />
            <Cells row="layer" label="layer 1" />
            <Cells row="conv" label="conv" />
          </Cache>
          <div className={OUTSIDE}>
            <Cells row="audio" label="0.4 s audio" />
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="text-sm font-medium text-[var(--theme-text-primary)]">Direct audio, one cache</div>
          <Cache name="KV cache">
            <Cells row="llm" label="LLM" />
          </Cache>
          <div className={`${OUTSIDE} space-y-2`}>
            <Cells row="embedding" label="embedding" />
            <Cells row="audio" label="0.4 s audio" />
          </div>
        </div>
      </div>
    </figure>
  );
}
