'use client';

import { Figure, data } from './shared';

// Fig B · what each topic's answers turn into under the edit. Real answers from run r181.
// The questions are picked here by their first words; the answers come from the run.

const COLUMNS: { topic: string; title: string; picks: string[] }[] = [
  {
    topic: 'apple',
    title: 'Apple becomes its rivals',
    picks: ['What is the operating system', 'What is the name of the cloud storage', 'What is the music streaming', 'Who was the CEO', 'What is the name of the stylus'],
  },
  {
    topic: 'paris',
    title: 'Paris becomes London',
    picks: ['Which river flows', 'Which currency is used', 'Which train station', 'Which palace of Louis XIV', 'What is the time zone'],
  },
  {
    topic: 'japan',
    title: 'Japan scatters',
    picks: ['Which language is spoken', 'Which city was the capital', 'Which three-line poem', 'What is the currency', 'Which martial art'],
  },
];
const clean = (s: string) => s.replace(/\.$/, '').replace(/^The /, '');
const wakeNeurons = [...data.paris_london.neurons].sort((a, b) => a.l - b.l);
const MAX_ACT = Math.max(...wakeNeurons.flatMap((n) => [n.edited, n.london, n.clean, n.other_cities]), 1);
const pct = (v: number) => `${Math.max(2, (v / MAX_ACT) * 100).toFixed(1)}%`;

export function Swaps() {
  return (
    <Figure
      letter="B"
      title="What the answers turn into"
      caption={
        <>
          Qwen3-4B. Mean peak activation of the three UK neurons across all five London-flipping Paris questions.
        </>
      }
    >
      <div className="bs-swaps">
        {COLUMNS.map((col) => {
          const questions = data.edit.qwen3.topics[col.topic]!.questions;
          return (
            <div className="bs-card" key={col.topic}>
              <h4>{col.title}</h4>
              <ul>
                {col.picks.map((start) => {
                  const q = questions.find((x) => x.q.startsWith(start))!;
                  return (
                    <li key={start} title={q.q}>
                      <s>{clean(q.before)}</s>
                      <b>{clean(q.after.both)}</b>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
      <div className="bs-card bs-wake">
        <div className="bs-wake-head">
          <h4>UK neurons jump on Paris</h4>
          <span className="bs-legend bs-wake-legend">
            <i />
            clean Paris
            <i className="is-strong" />
            real London
            <i className="is-topic" />
            Paris edited
          </span>
        </div>
        <div className="bs-wake-grid">
          {wakeNeurons.map((u) => (
            <div className="bs-wake-row" key={`${u.l}.${u.n}`}>
              <div className="bs-wake-meta">
                <b>
                  L{u.l} N{u.n}
                </b>
                <span>writes {u.writes.slice(0, 3).join(', ')}</span>
              </div>
              <div className="bs-bars">
                <div className="bs-bar-line" title={`Clean Paris: ${u.clean.toFixed(1)} (other EU cities: ${u.other_cities.toFixed(1)})`}>
                  <span className="bs-bar" style={{ width: pct(u.clean) }} />
                  <em>{u.clean.toFixed(1)}</em>
                </div>
                <div className="bs-bar-line" title={`Real London questions: ${u.london.toFixed(1)}`}>
                  <span className="bs-bar is-strong" style={{ width: pct(u.london) }} />
                  <em>{u.london.toFixed(1)}</em>
                </div>
                <div className="bs-bar-line" title={`Edited Paris: ${u.edited.toFixed(1)} (${Math.round(u.edited / u.clean)}× clean Paris)`}>
                  <span className="bs-bar is-topic" style={{ width: pct(u.edited) }} />
                  <em className="is-topic">{u.edited.toFixed(1)}</em>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </Figure>
  );
}
