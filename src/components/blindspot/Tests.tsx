'use client';

import { useState } from 'react';
import { Figure, data, percent, type Count } from './shared';

// Fig D · four cuts and what each breaks. The drawings are schematic.
// Qwen3-4B adds two seeds (route runs r199/r200, map runs r208/r209).
// Qwen3.5-4B is the fixed-norm same-token route map (seed 0).

const r3 = data.route.qwen3.rows;
const [a, b] = data.map.runs.map((run) => data.map.checks[run]!) as [Record<string, Count>, Record<string, Count>];
const few3: Count = [a['shared top 5']![0] + b['shared top 5']![0], a['shared top 5']![1] + b['shared top 5']![1]];

const r35 = data.qwen35_map.rows;
const few35: Count = data.qwen35_map.checks['shared top 5']!;

type ModelKey = 'qwen3' | 'qwen35';

type Kind = 'off' | 'route' | 'few' | 'random';
const N = 6;
const TOPIC = new Set([1, 2, 4]);
// [feeder, neuron, part of the topic route]
const LINKS: [number, number, boolean][] = [
  [0, 1, true],
  [1, 1, true],
  [1, 2, true],
  [3, 2, true],
  [3, 4, true],
  [5, 4, true],
  [2, 2, false],
  [4, 4, false],
  [0, 0, false],
  [2, 3, false],
  [5, 5, false],
];
const STRONG = new Set([1, 3]);
const RANDOM = new Set([2, 4]);
const x = (i: number) => 30 + i * 36;
const Y0 = 22;
const Y1 = 84;

function isCut(kind: Kind, from: number, to: number, route: boolean) {
  if (kind === 'route') return route;
  if (kind === 'few') return route && STRONG.has(from);
  if (kind === 'random') return !route && RANDOM.has(from) && TOPIC.has(to);
  return false;
}

function Drawing({ kind }: { kind: Kind }) {
  return (
    <svg viewBox="0 0 240 106" className="bs-mini" aria-hidden>
      {LINKS.map(([from, to, route]) => {
        const cut = isCut(kind, from, to, route);
        const mx = (x(from) + x(to)) / 2;
        const my = (Y0 + Y1) / 2;
        return (
          <g key={`${from}.${to}`}>
            <line className={`bs-link${route ? ' is-topic' : ''}${cut ? ' is-cut' : ''}`} x1={x(from)} y1={Y0 + 8} x2={x(to)} y2={Y1 - 8} />
            {cut && (
              <>
                <circle className="bs-halo" cx={mx} cy={my} r={6} />
                <path className={`bs-snip${route ? ' is-topic' : ''}`} d={`M${mx - 3},${my - 3} l6,6 M${mx + 3},${my - 3} l-6,6`} />
              </>
            )}
          </g>
        );
      })}
      {Array.from({ length: N }, (_, i) => (
        <g key={i}>
          <rect className="bs-cell" x={x(i) - 8} y={Y0 - 8} width={16} height={16} rx={3} />
          {kind === 'off' && TOPIC.has(i) ? (
            <g className="bs-cut is-topic">
              <rect x={x(i) - 8} y={Y1 - 8} width={16} height={16} rx={3} />
              <path d={`M${x(i) - 4},${Y1 - 4} l8,8 M${x(i) + 4},${Y1 - 4} l-8,8`} />
            </g>
          ) : (
            <rect className={TOPIC.has(i) ? 'bs-cell is-topic' : 'bs-cell'} x={x(i) - 8} y={Y1 - 8} width={16} height={16} rx={3} />
          )}
        </g>
      ))}
    </svg>
  );
}

const CARDS_BY_MODEL: Record<ModelKey, { kind: Kind; title: string; text: string; own: Count; other?: Count }[]> = {
  qwen3: [
    { kind: 'off', title: 'Neurons off', text: 'Zero all traced topic neurons, leaving inputs on.', own: r3['off|own']!, other: r3['off|other'] },
    { kind: 'route', title: 'Route cut', text: 'Leave them on. Cut the links that feed them on the topic.', own: r3['route1|own']!, other: r3['route1|other'] },
    { kind: 'few', title: 'Five neurons', text: 'Cut only the links from the 5 strongest early neurons.', own: few3 },
    { kind: 'random', title: 'Random cut', text: 'Cut links from random neurons in the same layers.', own: r3['random1|own']!, other: r3['random1|other'] },
  ],
  qwen35: [
    { kind: 'off', title: 'Neurons off', text: 'Zero all traced topic neurons, leaving inputs on.', own: r35['off|own']!, other: r35['off|other'] },
    { kind: 'route', title: 'Route cut', text: 'Leave them on. Cut the same-token links that feed them.', own: r35['route1|own']!, other: r35['route1|other'] },
    { kind: 'few', title: 'Five neurons', text: 'Cut only the links from the 5 strongest early neurons.', own: few35 },
    { kind: 'random', title: 'Random cut', text: 'Cut links from random neurons in the same layers.', own: r35['random1|own']!, other: r35['random1|other'] },
  ],
};

function Stat({ count, label, own }: { count?: Count; label: string; own?: boolean }) {
  return (
    <div className="bs-stat" title={count ? `${count[0]} of ${count[1]} questions` : undefined}>
      <b>{count ? `${percent(count)}%` : ''}</b>
      <span>
        <i className={own ? 'is-topic' : ''} />
        {label}
      </span>
    </div>
  );
}

export function Tests() {
  const [model, setModel] = useState<ModelKey>('qwen3');
  const cards = CARDS_BY_MODEL[model];
  return (
    <Figure
      letter="D"
      title="Four cuts"
      aside={
        <div className="bs-aside-row">
          <span className="bs-legend">
            <i className="is-topic" />
            topic neuron
            <i />
            other neuron
            <svg viewBox="0 0 12 12" aria-hidden>
              <path d="M2,2 l8,8 M10,2 l-8,8" />
            </svg>
            cut
          </span>
          <span className="bs-tabs" role="tablist" aria-label="Model">
            <button type="button" role="tab" aria-selected={model === 'qwen3'} onClick={() => setModel('qwen3')}>
              Qwen3-4B
            </button>
            <button type="button" role="tab" aria-selected={model === 'qwen35'} onClick={() => setModel('qwen35')}>
              Qwen3.5-4B
            </button>
          </span>
        </div>
      }
      caption={
        model === 'qwen3' ? (
          <>Schematic. Qwen3-4B across two seeds, with same-token and attention edges.</>
        ) : (
          <>Schematic. Qwen3.5-4B with fixed RMSNorm, same-token edges only, one seed.</>
        )
      }
    >
      <div className="bs-tests">
        {cards.map((c) => (
          <div className="bs-card" key={c.kind}>
            <h4>{c.title}</h4>
            <p>{c.text}</p>
            <Drawing kind={c.kind} />
            <div className="bs-stats">
              <Stat count={c.own} label="own topic broken" own />
              {c.other ? (
                <Stat count={c.other} label="other topics broken" />
              ) : (
                <div className="bs-stat">
                  <em>Other topics not measured</em>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </Figure>
  );
}
