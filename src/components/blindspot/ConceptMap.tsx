'use client';

import { useState } from 'react';
import { Figure, data, percent, type ConceptMapData, type MapNeuron } from './shared';

// Fig C · where a concept sits in Qwen3-4B, by layer. One row per thing that leads to the
// concept, with the neurons only that row uses. All rows join in a late stage that says the word.
// Right: the answer when that row is cut. Blue is from run r075, the topics from r208.
// Rows and labels are picked in scripts/blindspot/extract.py.

const TABS = ['blue', 'japan', 'paris', 'apple'];

const W = 760;
const LEFT = 124;
const COL = 12.3;
const TOP = 34;
const ROW = 66;
const LAYERS = 36;
const x = (layer: number) => LEFT + layer * COL + COL / 2;
const rowY = (i: number) => TOP + ROW / 2 + i * ROW;
const hasLetters = (s: string) => /\p{L}/u.test(s);

/** Labels go above their dot, or below when the label before is in the way. */
function place(neurons: MapNeuron[], y: number) {
  let above = -1e9;
  return [...neurons]
    .sort((a, b) => a.l - b.l)
    .map((f) => {
      const w = f.label.length * 6.6 + 12;
      const up = x(f.l) - w / 2 > above;
      if (up) above = x(f.l) + w / 2;
      return { ...f, id: `${f.l}.${f.n}`, x: x(f.l), y, ty: up ? y - 12 : y + 21 };
    });
}

function layout(map: ConceptMapData) {
  const hubY = rowY(map.rows.length);
  // the shaded stage starts one layer before the first shared neuron
  const from = x(Math.min(...map.shared.map((s) => s.l)) - 1) - COL / 2;
  const to = x(LAYERS - 1) + COL / 2;
  const rows = map.rows.map((row, i) => ({ ...row, y: rowY(i), dots: place(row.neurons, rowY(i)) }));
  return { rows, shared: place(map.shared, hubY), hubY, band: { from, to, mid: (from + to) / 2 }, right: to + 16, height: TOP + (map.rows.length + 1) * ROW + 22 };
}

type Dot = ReturnType<typeof place>[number];

function Tip({ dot }: { dot: Dot }) {
  const lines = [`layer ${dot.l}, neuron ${dot.n}`, hasLetters(dot.fires_at) ? `fires at "${dot.fires_at}"` : '', `writes ${dot.writes.filter(hasLetters).join(', ') || 'no readable word'}`].filter(Boolean);
  const w = Math.max(...lines.map((l) => l.length)) * 6.3 + 20;
  const h = lines.length * 15 + 12;
  const tx = Math.min(W - w - 2, Math.max(2, dot.x - w / 2));
  const ty = dot.y - 20 - h;
  return (
    <g className="bs-tip" pointerEvents="none">
      <rect x={tx} y={ty} width={w} height={h} rx={5} />
      {lines.map((line, i) => (
        <text key={line} x={tx + 10} y={ty + 18 + i * 15}>
          {line}
        </text>
      ))}
    </g>
  );
}

export function ConceptMap() {
  const [tab, setTab] = useState('blue');
  const [row, setRow] = useState<number | null>(null);
  const [dot, setDot] = useState<Dot | null>(null);
  const map = data.maps[tab]!;
  const { rows, shared, hubY, band, right, height } = layout(map);
  const pick = (id: string) => {
    setTab(id);
    setRow(null);
    setDot(null);
  };

  return (
    <Figure
      letter="C"
      title="Input routes by layer"
      aside={
        <span className="bs-tabs" role="tablist" aria-label="Concept">
          {TABS.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={id === tab} onClick={() => pick(id)}>
              {data.label[id]![0]!.toUpperCase() + data.label[id]!.slice(1)}
            </button>
          ))}
        </span>
      }
      caption={
        <>
          Qwen3-4B. With {map.cut}, {map.lost[0]} of {map.lost[1]} questions lose {map.says}
          {map.others ? `, and ${percent(map.others)}% of other questions do` : ''}. Labels are my reading.
        </>
      }
    >
      <div className={`bs-scroll${tab === 'blue' ? ' bs-blue' : ''}`}>
        <svg viewBox={`0 0 ${W} ${height}`} className="bs-map" role="img" aria-label={`Neurons by layer for each thing, joining in a late stage that says ${map.says}`}>
          <rect className="bs-band" x={band.from} y={TOP - 20} width={band.to - band.from} height={height - TOP - 6} rx={8} />
          <text className="bs-col is-topic" x={band.mid} y={TOP - 4} textAnchor="middle">
            says &quot;{map.says}&quot;
          </text>
          <text className="bs-col" x={right} y={TOP - 4}>
            {map.cut}
          </text>

          {rows.map((r, i) => {
            const last = Math.max(...r.neurons.map((d) => d.l));
            return (
              <g key={r.name} className={`bs-rowg${row !== null && row !== i ? ' is-dim' : ''}${row === i ? ' is-on' : ''}`} onMouseEnter={() => setRow(i)} onMouseLeave={() => setRow(null)}>
                <rect className="bs-hit" x={0} y={r.y - ROW / 2} width={W} height={ROW} />
                <line className="bs-lane" x1={LEFT} x2={band.to} y1={r.y} y2={r.y} />
                <path className="bs-join" d={`M${x(last) + 6},${r.y} C${band.mid},${r.y} ${band.from},${hubY} ${band.mid - 8},${hubY - 6}`} />
                <text className="bs-row" x={0} y={r.y + 5}>
                  {r.name}
                </text>
                {r.dots.map((d) => (
                  <g key={d.id} onMouseEnter={() => setDot(d)} onMouseLeave={() => setDot(null)}>
                    <circle className="bs-hit" cx={d.x} cy={d.y} r={11} />
                    <circle className="bs-dot" cx={d.x} cy={d.y} r={5} />
                    <text className="bs-writes" x={d.x} y={d.ty} textAnchor="middle">
                      {d.label}
                    </text>
                  </g>
                ))}
                {r.answers.map((a, j) => (
                  <text key={a.thing} className="bs-answer" x={right} y={r.y + 4 + (j - (r.answers.length - 1) / 2) * 17}>
                    {a.thing} → {a.answer}
                  </text>
                ))}
              </g>
            );
          })}

          <line className="bs-lane" x1={LEFT} x2={band.to} y1={hubY} y2={hubY} />
          <text className="bs-row" x={0} y={hubY + 5}>
            Shared
          </text>
          {shared.map((d) => (
            <g key={d.id} onMouseEnter={() => setDot(d)} onMouseLeave={() => setDot(null)}>
              <circle className="bs-hit" cx={d.x} cy={d.y} r={11} />
              <circle className="bs-dot is-topic" cx={d.x} cy={d.y} r={5.5} />
              <text className="bs-writes" x={d.x} y={d.ty} textAnchor="middle">
                {d.label}
              </text>
            </g>
          ))}

          {[0, 5, 10, 15, 20, 25, 30, 35].map((l) => (
            <text key={l} className="bs-where" x={x(l)} y={height - 4} textAnchor="middle">
              {l}
            </text>
          ))}
          <text className="bs-where" x={0} y={height - 4}>
            layer
          </text>
          {dot && <Tip dot={dot} />}
        </svg>
      </div>
    </Figure>
  );
}
