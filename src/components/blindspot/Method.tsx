'use client';

import { Fragment, type ReactNode } from 'react';
import { Figure, data } from './shared';

// Fig A · how the topic neurons are found and switched off. The three drawings are schematic.
// The answers under them are real, from run r181.

const COLS = 8;
const ROWS = 5;
const HOT = new Set(['0.1', '0.5', '1.3', '1.6', '2.2', '2.5', '3.3', '3.4', '4.1', '4.6']);
const TOPIC = new Set(['1.3', '2.5', '3.3', '3.4']);
const cx = (c: number) => 40 + c * 24;
const cy = (r: number) => 22 + r * 24;

function Grid({ mode }: { mode: 'score' | 'off' }) {
  const cells: ReactNode[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const id = `${r}.${c}`;
      const x = cx(c);
      const y = cy(r);
      if (mode === 'off' && TOPIC.has(id))
        cells.push(
          <g key={id} className="bs-cut is-topic">
            <rect x={x} y={y} width={18} height={18} rx={3} />
            <path d={`M${x + 5},${y + 5} l8,8 M${x + 13},${y + 5} l-8,8`} />
          </g>,
        );
      else cells.push(<rect key={id} className={mode === 'score' && HOT.has(id) ? 'bs-cell is-scored' : 'bs-cell'} x={x} y={y} width={18} height={18} rx={3} />);
    }
  return (
    <svg viewBox="0 0 248 148" className="bs-mini" aria-hidden>
      <text x={cx(0) + (COLS * 24 - 6) / 2} y={13} textAnchor="middle">
        neurons
      </text>
      <text x={24} y={cy(0) + (ROWS * 24 - 6) / 2} textAnchor="middle" transform={`rotate(-90 24 ${cy(0) + (ROWS * 24 - 6) / 2})`}>
        layers
      </text>
      {cells}
    </svg>
  );
}

// [x, y, on the topic path, label]
const NODES: [number, number, boolean, string][] = [
  [34, 42, false, ''],
  [34, 108, true, 'Osaka'],
  [100, 30, false, ''],
  [112, 84, true, 'Japan'],
  [176, 44, false, ''],
  [196, 104, true, '"J"'],
];
const LINKS: [number, number][] = [
  [0, 2],
  [0, 3],
  [1, 3],
  [2, 4],
  [3, 5],
  [4, 5],
];

function Path() {
  return (
    <svg viewBox="0 0 248 148" className="bs-mini" aria-hidden>
      {LINKS.map(([from, to]) => {
        const a = NODES[from]!;
        const b = NODES[to]!;
        return <line key={`${from}.${to}`} className={a[2] && b[2] ? 'bs-link is-topic' : 'bs-link'} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />;
      })}
      {NODES.map(([x, y, topic, word]) => (
        <g key={`${x}.${y}`}>
          <circle className={topic ? 'bs-node is-topic' : 'bs-node'} cx={x} cy={y} r={9} />
          {word && (
            <text className="bs-word" x={x} y={y + 25} textAnchor="middle">
              {word}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
}

const PICK: [string, string][] = [
  ['apple', 'What is the operating system of the phones'],
  ['paris', 'Which river flows through'],
  ['japan', 'What title does the monarch'],
];
const answers = PICK.map(([topic, start]) => data.edit.qwen3.topics[topic]!.questions.find((x) => x.q.startsWith(start))!);
const clean = (s: string) => s.replace(/\.$/, '');

const STEPS: { title: string; text: string; drawing: ReactNode }[] = [
  { title: 'Score the neurons', text: 'How much does each neuron drive the answer to one question?', drawing: <Grid mode="score" /> },
  { title: 'Follow the path back', text: 'Keep the neurons on the path whose output writes the topic.', drawing: <Path /> },
  {
    title: 'Switch them off',
    text: `Zero ${data.edit.qwen3.topics.japan!.neurons} neurons for Japan, then trace again until the answer flips.`,
    drawing: <Grid mode="off" />,
  },
];

export function Method() {
  return (
    <Figure
      letter="A"
      title="Find and zero topic neurons"
      caption={
        <>
          Schematic. Answers from Qwen3-4B.
        </>
      }
    >
      <div className="bs-steps">
        {STEPS.map((s, i) => (
          <Fragment key={s.title}>
            {i > 0 && (
              <span className="bs-arrow" aria-hidden>
                →
              </span>
            )}
            <div className="bs-card">
              <span className="bs-step">Step {i + 1}</span>
              <h4>{s.title}</h4>
              <p>{s.text}</p>
              {s.drawing}
            </div>
          </Fragment>
        ))}
      </div>
      <div className="bs-card bs-flips">
        <h4>After the edit</h4>
        <div className="bs-flip-row">
          {answers.map((r) => (
            <div className="bs-flip" key={r.q}>
              <span className="bs-flip-q">{r.q}</span>
              <span className="bs-flip-a">
                <s>{clean(r.before)}</s>
                <i aria-hidden>→</i>
                <b>{clean(r.after.both)}</b>
              </span>
            </div>
          ))}
        </div>
      </div>
    </Figure>
  );
}
