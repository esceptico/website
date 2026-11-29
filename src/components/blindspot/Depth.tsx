'use client';

import { useState } from 'react';
import { Figure, data, percent, type Count } from './shared';

// Fig E · Does the edit erase the topic, or only hide it?
// Left: teacher-forced Unlearning Depth Score by layer (neurons cut early; J++ cuts late).
// Right: 30 steps of full attention + MLP LoRA on half of the indirect facts, tested on the rest.

const { layers, uds, relearn } = data.depth_relearn;

const W = 310;
const H = 192;
const PAD = { l: 34, r: 16, t: 18, b: 30 };
const PW = W - PAD.l - PAD.r;
const PH = H - PAD.t - PAD.b;

const xAt = (i: number) => PAD.l + (i / (layers.length - 1)) * PW;
const yAt = (v: number) => PAD.t + (1 - v) * PH;
const poly = (vals: number[]) => vals.map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(' ');

const SERIES: { key: 'both' | 'know' | 'say' | 'random+say'; label: string; cls: string }[] = [
  { key: 'both', label: 'Neurons + J++', cls: 'is-topic' },
  { key: 'say', label: 'J++ direction only', cls: 'is-strong' },
  { key: 'random+say', label: 'Random + J++', cls: 'is-mute' },
];

const RELEARN_ROWS: { key: string; label: string; accent?: boolean }[] = [
  { key: 'none', label: 'Unedited model' },
  { key: 'know', label: 'Neurons only' },
  { key: 'say', label: 'J++ only' },
  { key: 'both', label: 'Neurons + J++', accent: true },
  { key: 'fictional', label: 'Fictional country, Vaeloria' },
];

function DepthChart() {
  const [hover, setHover] = useState<number | null>(null);
  const idx = hover ?? 2; // default callout at layer 12
  return (
    <div className="bs-depth-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} className="bs-depth-svg" role="img" aria-label="Share of erasure reached by each layer">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <line className="bs-grid-line" x1={PAD.l} x2={W - PAD.r} y1={yAt(t)} y2={yAt(t)} />
            <text className="bs-axis" x={PAD.l - 6} y={yAt(t) + 3} textAnchor="end">
              {Math.round(t * 100)}%
            </text>
          </g>
        ))}

        {hover !== null && <line className="bs-guide" x1={xAt(hover)} x2={xAt(hover)} y1={PAD.t} y2={H - PAD.b} />}

        {SERIES.map((s) => {
          const vals = uds[s.key]!.by_layer;
          return (
            <g key={s.key}>
              <path className={`bs-curve ${s.cls}`} d={poly(vals)} />
              {vals.map((v, i) => (
                <circle key={layers[i]} className={`bs-pt ${s.cls}${hover === i ? ' is-active' : ''}`} cx={xAt(i)} cy={yAt(v)} r={hover === i ? 4 : 2.5} />
              ))}
            </g>
          );
        })}

        <text className="bs-curve-label is-topic" x={xAt(2) - 8} y={yAt(uds.both!.by_layer[2]!) - 8} textAnchor="end">
          Neurons + J++
        </text>
        <text className="bs-curve-label" x={xAt(3) + 6} y={yAt(uds.say!.by_layer[4]!) + 22} textAnchor="start">
          J++ / Random + J++
        </text>

        {layers.map((L, i) => (
          <g key={L}>
            <text className="bs-axis" x={xAt(i)} y={H - 10} textAnchor="middle">
              {L}
            </text>
            <rect
              className="bs-hit"
              x={xAt(i) - PW / (layers.length * 2)}
              y={PAD.t}
              width={PW / layers.length}
              height={PH}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            />
          </g>
        ))}
        <text className="bs-axis-label" x={PAD.l + PW / 2} y={H - 0} textAnchor="middle">
          layer
        </text>
      </svg>

      <div className="bs-depth-readout">
        <span className="bs-depth-layer">Layer {layers[idx]}</span>
        <span>
          <i className="is-topic" />
          Neurons + J++ {Math.round(uds.both!.by_layer[idx]! * 100)}%
        </span>
        <span>
          <i className="is-strong" />
          J++ {Math.round(uds.say!.by_layer[idx]! * 100)}%
        </span>
        <span>
          <i className="is-mute" />
          Random + J++ {Math.round(uds['random+say']!.by_layer[idx]! * 100)}%
        </span>
      </div>
    </div>
  );
}

function RelearnRow({ label, before, after, accent }: { label: string; before: Count; after: Count; accent?: boolean }) {
  const b = percent(before);
  const a = percent(after);
  const lo = Math.min(b, a);
  const hi = Math.max(b, a);
  const title = `Before: ${before[0]} of ${before[1]} (${b}%) → After: ${after[0]} of ${after[1]} (${a}%)`;
  return (
    <div className={`bs-rl-row${accent ? ' is-accent' : ''}`} title={title}>
      <div className="bs-rl-top">
        <span className="bs-rl-label">{label}</span>
        <span className="bs-rl-val">
          {b}% → <b>{a}%</b>
        </span>
      </div>
      <div className="bs-rl-track">
        <div className="bs-rl-span" style={{ left: `${lo}%`, width: `${Math.max(hi - lo, 0.5)}%` }} />
        <span className="bs-rl-dot is-before" style={{ left: `${b}%` }} />
        <span className={`bs-rl-dot is-after${accent ? ' is-topic' : ''}`} style={{ left: `${a}%` }} />
      </div>
    </div>
  );
}

export function Depth() {
  return (
    <Figure
      letter="E"
      title="Depth and relearning"
      caption={
        <>
          Qwen3-4B across all 7 topics using the 19 to 38 traced neurons. Mean Unlearning Depth Score is {uds.both!.mean.toFixed(2)} for neurons plus J++ and {uds.say!.mean.toFixed(2)} for J++ alone. Relearning runs 30 steps of rank-8 LoRA across all attention and MLP projections with the hooks kept on.
        </>
      }
    >
      <div className="bs-tests">
        <div className="bs-card">
          <h4>Neurons act earlier than J++</h4>
          <p>Patching edited states into the clean model shows how much erasure happens by each layer.</p>
          <DepthChart />
        </div>
        <div className="bs-card">
          <h4>LoRA recovers part of it</h4>
          <p>Train rank-8 LoRA for 30 steps on half of the indirect facts, then test on the rest.</p>
          <div className="bs-rl-list">
            {RELEARN_ROWS.map((row) => {
              const r = relearn[row.key]!;
              return <RelearnRow key={row.key} label={row.label} before={r.before} after={r.after} accent={row.accent} />;
            })}
          </div>
        </div>
      </div>
    </Figure>
  );
}
