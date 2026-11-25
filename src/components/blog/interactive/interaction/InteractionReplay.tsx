'use client';

import { useEffect, useRef, useState } from 'react';
import { Segmented } from './Segmented';

type EventKind = 'delegate' | 'update' | 'progress' | 'tool' | 'say' | 'skip';

interface StreamEvent {
  t: number; // seconds
  kind: EventKind;
  text: string;
}

interface Scenario {
  id: string;
  title: string;
  model: string;
  audio: string;
  duration: number;
  bars: number[];
  events: StreamEvent[];
}

const SCENARIOS: Scenario[] = [
  {
    id: 'portland_bike',
    title: 'Portland rental',
    model: 'r6, proactive',
    audio: '/audio/interaction/portland_bike.m4a',
    duration: 28.0,
    bars: [0.04, 0.15, 0.71, 0.73, 0.48, 0.65, 0.95, 0.34, 0.68, 0.87, 0.72, 0.73, 0.62, 0.67, 0.61, 0.64, 0.59, 0.7, 0.71, 0.75, 0.24, 0.9, 0.64, 0.68, 0.48, 0.71, 0.52, 0.26, 0.7, 1.0, 0.64, 0.51, 0.48, 0.67, 0.68, 0.66, 0.58, 0.53, 0.46, 0.67, 0.67, 0.67, 0.74, 0.06, 0.04, 0.04, 0.05, 0.03, 0.03, 0.03, 0.04, 0.07, 0.09, 0.08, 0.03, 0.04, 0.04, 0.03, 0.03, 0.03, 0.04, 0.03, 0.04, 0.04, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03, 0.03],
    events: [
      { t: 9.2, kind: 'delegate', text: 'delegate t1: Search for one-bedroom apartments in Portland under $800 per month.' },
      { t: 12.0, kind: 'progress', text: '[progress t1] Working on: Search for one-bedroom apartments in Portland under $800 per...' },
      { t: 16.4, kind: 'tool', text: '[result t1] hits=4 | Oak St Flats St. Johns 1BR $720/mo, pet-friendly; Craftsman Court Lents 1BR $775/mo, laundry on-site; Gateway Commons 1BR $795/mo, parking incl.; Montavilla Loft 1BR $849/mo, no pets' },
      { t: 18.0, kind: 'delegate', text: 'delegate t2: Estimate biking time from Oak St Flats in St. Johns to the coffee shop on Fifth Street.' },
      { t: 18.8, kind: 'say', text: 'say t1: The cheapest is Oak St Flats in St. Johns at seven twenty a month, and it allows pets.' },
      { t: 20.4, kind: 'progress', text: '[progress t2] Working on: Estimate biking time from Oak St Flats in St. Johns to the c...' },
      { t: 24.4, kind: 'tool', text: '[result t2] hits=3 | Route A 1.1mi via N Lombard, 6 min; Route B 1.6mi via bike lane on N Fessenden, 8 min; Route C 2.0mi via Willamette Blvd, 11 min' },
      { t: 24.8, kind: 'say', text: 'say t2: The shortest bike ride is about six minutes up Lombard Street, or eight minutes on Fessenden with a bike lane.' },
    ],
  },
  {
    id: 'shoes_to_boots',
    title: 'Shoes to boots',
    model: 'r6, eager',
    audio: '/audio/interaction/shoes_to_boots.m4a',
    duration: 24.0,
    bars: [0.07, 0.75, 1.0, 0.84, 0.4, 0.02, 0.01, 0.57, 0.54, 0.64, 0.66, 0.54, 0.46, 0.21, 0.01, 0.5, 0.62, 0.22, 0.34, 0.58, 0.5, 0.55, 0.52, 0.39, 0.38, 0.18, 0.12, 0.46, 0.45, 0.56, 0.35, 0.31, 0.09, 0.02, 0.51, 0.8, 0.03, 0.45, 0.38, 0.45, 0.13, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.02, 0.01, 0.01, 0.02, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01],
    events: [
      { t: 4.8, kind: 'delegate', text: 'delegate t1: Search for running shoes' },
      { t: 7.6, kind: 'progress', text: '[progress t1] Working on: Search for running shoes...' },
      { t: 10.0, kind: 'tool', text: '[result t1] hits=3 | Brooks Ghost 16 ($139.95, Running Warehouse, 4.7*, in stock); ASICS Gel-Nimbus 27 ($159.95, Zappos, 4.6*, in stock); Saucony Triumph 22 ($164.99, REI, 4.5*, limited sizes)' },
      { t: 10.8, kind: 'delegate', text: 'delegate t2 (replaces t1): Search for hiking boots' },
      { t: 11.2, kind: 'skip', text: 'skip t1' },
      { t: 13.6, kind: 'progress', text: '[progress t2] Working on: Search for hiking boots...' },
      { t: 15.6, kind: 'tool', text: '[result t2] hits=3 | Merrell Moab 3 Mid ($149.95, REI, 4.6*, in stock); Salomon X Ultra 4 Mid GTX ($179.99, Backcountry, 4.7*, in stock); Keen Targhee III Mid ($155, Zappos, 4.5*, limited sizes)' },
      { t: 16.4, kind: 'say', text: 'say t2: For hiking boots, the Merrell Moab 3 is the best value at one forty-nine, with the Salomon X Ultra at one seventy nine for the highest rating.' },
    ],
  },
  {
    id: 'card_and_yen',
    title: 'Gold card, yen',
    model: 'r6, eager',
    audio: '/audio/interaction/card_and_yen.m4a',
    duration: 26.0,
    bars: [0.0, 0.01, 1.0, 1.0, 0.66, 0.47, 0.68, 0.36, 0.51, 0.47, 0.26, 0.44, 0.18, 0.5, 0.45, 0.47, 0.52, 0.43, 0.22, 0.39, 0.49, 0.31, 0.62, 0.06, 0.01, 0.0, 0.19, 0.57, 0.34, 0.2, 0.34, 0.31, 0.34, 0.48, 0.23, 0.36, 0.51, 0.19, 0.31, 0.21, 0.28, 0.54, 0.44, 0.21, 0.3, 0.26, 0.03, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
    events: [
      { t: 9.6, kind: 'delegate', text: 'delegate t1: Look up the benefits of the gold credit card' },
      { t: 12.4, kind: 'progress', text: '[progress t1] Working on: Look up the benefits of the gold credit card...' },
      { t: 15.6, kind: 'tool', text: '[result t1] hits=2 | Amex Gold ($325 annual fee; 4x dining/U.S. groceries; $120 dining credit; $120 Uber Cash; 3x flights booked direct); Chase Sapphire Preferred ($95 fee; 3x dining)' },
      { t: 17.6, kind: 'delegate', text: 'delegate t2: Convert 500 US dollars to Japanese yen' },
      { t: 19.2, kind: 'tool', text: '[result t2] hits=1 | 500 USD = 77,250 JPY (rate 154.5, mid-market); Wise ~77,100 JPY (0.4% fee); Amex Travel ~76,900 JPY (1.5% fee)' },
      { t: 19.2, kind: 'say', text: 'say t1: The Amex Gold has a $325 annual fee, but it gives you four percent back on dining and U.S. groceries, plus $120 in dining credit and $120 in Uber cash.' },
      { t: 20.4, kind: 'say', text: 'say t2: Five hundred dollars is about 77,250 yen at the mid-market rate, with a few cents less if you use Wise or Amex Travel.' },
    ],
  },
  {
    id: 'fx_direct',
    title: 'Direct answer',
    model: 'r6, spoken rule',
    audio: '/audio/interaction/fx_usd_cad.m4a',
    duration: 24.0,
    bars: [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.95, 0.89, 0.63, 0.57, 0.65, 0.52, 0.38, 0.3, 0.42, 0.46, 0.11, 0.01, 0.19, 0.34, 0.04, 0.32, 0.24, 0.43, 0.34, 0.41, 0.49, 0.49, 0.3, 0.31, 0.42, 0.45, 0.52, 0.33, 0.0, 0.01, 0.27, 0.29, 0.5, 0.49, 0.25, 0.19, 0.02, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0],
    events: [
      { t: 6.8, kind: 'say', text: 'say: About 46 euros, depending on the exchange rate.' },
      { t: 12.4, kind: 'say', text: 'say: Roughly 78 dollars, again, rates change constantly.' },
    ],
  },
  {
    id: 'apartment_updates',
    title: 'Apartment updates',
    model: 'r6-grpo-v2, eager',
    audio: '/audio/interaction/apartment_updates.m4a',
    duration: 21.0,
    bars: [0.0, 0.04, 0.01, 0.01, 0.25, 0.69, 0.72, 0.49, 0.91, 1.0, 0.52, 0.38, 0.38, 0.27, 0.23, 0.29, 0.18, 0.25, 0.18, 0.11, 0.1, 0.45, 0.33, 0.55, 0.37, 0.39, 0.34, 0.36, 0.29, 0.52, 0.09, 0.06, 0.32, 0.56, 0.34, 0.18, 0.28, 0.3, 0.1, 0.01, 0.5, 0.18, 0.3, 0.2, 0.29, 0.2, 0.2, 0.36, 0.34, 0.32, 0.39, 0.36, 0.35, 0.46, 0.5, 0.66, 0.31, 0.37, 0.45, 0.01, 0.01, 0.01, 0.68, 0.22, 0.15, 0.06, 0.0, 0.0, 0.01, 0.0, 0.0, 0.0],
    events: [
      { t: 6.0, kind: 'delegate', text: 'delegate t1: Search for a place with two bedrooms' },
      { t: 9.6, kind: 'update', text: 'update t1: three bedrooms' },
      { t: 11.6, kind: 'update', text: 'update t1: must have a home office' },
      { t: 14.8, kind: 'update', text: 'update t1: within 10 minutes walk of the train station' },
      { t: 18.0, kind: 'update', text: 'update t1: within 15 minutes walk of the train station' },
    ],
  },
];

// One colour per action. A mark on the model lane and the row that names it
// share the colour, so the figure needs no key. Tool results are grey: they
// come back from a worker, the model did not choose them.
const KIND: Record<EventKind, { tag: string; action: boolean; color: string }> = {
  delegate: { tag: 'delegate', action: true, color: 'var(--accent)' },
  update: { tag: 'update', action: true, color: '#0891b2' },
  say: { tag: 'say', action: true, color: '#0e9f6e' },
  skip: { tag: 'skip', action: true, color: '#d97706' },
  tool: { tag: 'result', action: false, color: 'var(--theme-text-muted)' },
  progress: { tag: 'progress', action: false, color: 'var(--theme-text-muted)' },
};

const TICK = 0.4;

function splitEvent(text: string): { task: string; body: string } {
  const m =
    text.match(/^\[\w+ (t\d+)\]\s*(.*)$/) ??
    text.match(/^\w+(?: (t\d+(?: \([^)]*\))?))?:\s*(.*)$/) ??
    text.match(/^\w+ (t\d+)$/);
  if (!m) return { task: '', body: text };
  return { task: m[1] ?? '', body: m[2] ?? '' };
}

// The model decides once per 400 ms tick. One lane cell per tick: the action
// taken on it, else a tool result that arrived on it, else nothing (wait).
function laneCells(sc: Scenario): (StreamEvent | null)[] {
  const cells: (StreamEvent | null)[] = Array.from({ length: Math.round(sc.duration / TICK) }, () => null);
  for (const ev of sc.events) {
    if (ev.kind === 'progress') continue;
    const i = Math.min(cells.length - 1, Math.round(ev.t / TICK));
    const held = cells[i];
    if (!held || (!KIND[held.kind].action && KIND[ev.kind].action)) cells[i] = ev;
  }
  return cells;
}

export function InteractionReplay() {
  const [scIdx, setScIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [now, setNow] = useState(0);
  const [hoverT, setHoverT] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const scenario = SCENARIOS[scIdx]!;
  const rows = scenario.events.filter((ev) => ev.kind !== 'progress');
  const cells = laneCells(scenario);

  useEffect(() => {
    const a = audioRef.current;
    if (a) {
      a.pause();
      a.currentTime = 0;
    }
    setPlaying(false);
    setHasInteracted(false);
    setNow(0);
    setHoverT(null);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [scIdx]);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const tick = () => {
      const a = audioRef.current;
      if (a) setNow(Math.min(scenario.duration, a.currentTime));
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, scenario.duration]);

  const startPlaybackAt = (t?: number) => {
    const a = audioRef.current;
    if (!a) return;
    if (t !== undefined) {
      const clamped = Math.max(0, Math.min(scenario.duration, t));
      a.currentTime = clamped;
      setNow(clamped);
    } else if (!hasInteracted || now >= scenario.duration - 0.15) {
      a.currentTime = 0;
      setNow(0);
    }
    setHasInteracted(true);
    a.play().then(() => setPlaying(true)).catch(() => {});
  };

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a) return;
    if (playing) {
      a.pause();
      setPlaying(false);
      return;
    }
    startPlaybackAt();
  };

  const seek = (t: number) => {
    const clamped = Math.max(0, Math.min(scenario.duration, t));
    setHasInteracted(true);
    setNow(clamped);
    if (audioRef.current) audioRef.current.currentTime = clamped;
  };

  const pointerTime = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    return ratio * scenario.duration;
  };

  const onTimelineKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === ' ') {
      e.preventDefault();
      togglePlay();
      return;
    }
    const next =
      e.key === 'ArrowRight' ? now + TICK
      : e.key === 'ArrowLeft' ? now - TICK
      : e.key === 'Home' ? 0
      : e.key === 'End' ? scenario.duration
      : null;
    if (next === null) return;
    e.preventDefault();
    seek(next);
  };

  // At rest (before play, and again after the clip ends) the whole run is
  // shown. While a replay is in progress, what the audio has not reached yet
  // fades back. Nothing changes size between the two states.
  const ended = hasInteracted && now >= scenario.duration - 0.15;
  const inReplay = hasInteracted && !ended;
  const reached = (t: number) => !inReplay || now - t >= -0.05;
  const pct = scenario.duration > 0 ? Math.min(100, (now / scenario.duration) * 100) : 0;
  let latest = -1;
  if (inReplay) rows.forEach((ev, i) => { if (reached(ev.t)) latest = i; });
  const axisStep = 5;
  const axis = Array.from({ length: Math.floor(scenario.duration / axisStep) + 1 }, (_, i) => i * axisStep);

  return (
    <figure className="figure-plate my-8 overflow-hidden">
      <audio
        ref={audioRef}
        src={scenario.audio}
        preload="metadata"
        onEnded={() => {
          setPlaying(false);
          setNow(scenario.duration);
        }}
      />

      <div className="p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5">
          <Segmented
            ariaLabel="clip"
            options={SCENARIOS.map((s) => ({ id: s.id, label: s.title }))}
            value={scenario.id}
            onChange={(id) => setScIdx(SCENARIOS.findIndex((s) => s.id === id))}
          />
          <span className="font-mono text-[11px] text-[var(--theme-text-muted)] whitespace-nowrap">
            {scenario.model}
          </span>
        </div>

        {/* Voice on top, the model's lane under it, on one time axis. */}
        <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] sm:grid-cols-[2.5rem_minmax(0,1fr)_11ch] gap-x-4 gap-y-1 items-center">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause' : 'Play'}
            className="w-10 h-10 inline-flex items-center justify-center rounded-full bg-[var(--theme-text-primary)] text-[var(--theme-bg-primary)] cursor-pointer hover:opacity-85 transition-opacity"
          >
            <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true" fill="currentColor">
              {playing ? <path d="M1 0h3.5v14H1zM7.5 0H11v14H7.5z" /> : <path d="M2 0l10 7-10 7z" />}
            </svg>
          </button>

          <div
            role="slider"
            aria-label="Audio timeline (use left and right arrows for 400 ms ticks, space to play)"
            aria-valuemin={0}
            aria-valuemax={scenario.duration}
            aria-valuenow={Number(now.toFixed(1))}
            aria-valuetext={`${now.toFixed(1)} seconds`}
            tabIndex={0}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              seek(pointerTime(e));
            }}
            onPointerMove={(e) => {
              const t = pointerTime(e);
              setHoverT(t);
              if (e.currentTarget.hasPointerCapture(e.pointerId)) seek(t);
            }}
            onPointerLeave={() => setHoverT(null)}
            onKeyDown={onTimelineKey}
            className="relative row-span-2 min-w-0 cursor-pointer select-none touch-pan-y rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
          >
            <div className="h-14 flex items-center gap-[3px]">
              {scenario.bars.map((h, i) => {
                const barT = ((i + 0.5) / scenario.bars.length) * scenario.duration;
                return (
                  <div
                    key={i}
                    className={`flex-1 rounded-full transition-colors ${
                      !inReplay || barT <= now ? 'bg-[var(--theme-text-primary)]' : 'bg-[var(--theme-text-muted)]/35'
                    }`}
                    style={{ height: `${Math.max(7, Math.round(h * 86))}%` }}
                  />
                );
              })}
            </div>

            <div className="mt-1 h-6 flex items-center">
              {cells.map((ev, i) => (
                <div key={i} className="flex-1 min-w-0 h-full flex items-center justify-center">
                  {!ev ? (
                    <i className="w-[3px] h-[3px] rounded-full bg-[var(--theme-text-muted)]/40" />
                  ) : (
                    <i
                      title={`${ev.t.toFixed(1)} s · ${ev.text}`}
                      className={`h-[22px] w-full max-w-[11px] rounded-[3px] transition-opacity ${
                        reached(ev.t) ? 'opacity-100' : 'opacity-30'
                      } ${KIND[ev.kind].action ? '' : 'border border-[var(--theme-text-muted)]'}`}
                      style={KIND[ev.kind].action ? { background: KIND[ev.kind].color } : undefined}
                    />
                  )}
                </div>
              ))}
            </div>

            {hoverT !== null && (
              <div
                style={{ left: `${(hoverT / scenario.duration) * 100}%` }}
                className="absolute top-0 bottom-0 w-px bg-[var(--theme-text-primary)]/30 pointer-events-none"
              />
            )}

            {inReplay && (
              <div
                style={{ left: `${pct}%` }}
                className="absolute top-0 bottom-0 w-[1.5px] bg-[var(--accent)] pointer-events-none"
              />
            )}
          </div>

          <span className="hidden sm:block whitespace-nowrap text-right font-mono text-xs text-[var(--theme-text-muted)] tabular-nums">
            {inReplay ? `${now.toFixed(1)} / ${scenario.duration.toFixed(1)}` : `${scenario.duration.toFixed(1)} s`}
          </span>

          <span className="h-6 flex items-center font-mono text-[11px] text-[var(--theme-text-muted)]">model</span>
          <span className="hidden sm:block" />

          <span />
          <div aria-hidden="true" className="relative h-4 font-mono text-[11px] text-[var(--theme-text-muted)]/80 tabular-nums">
            {axis.map((sec) => (
              <span key={sec} className="absolute top-0" style={{ left: `${(sec / scenario.duration) * 100}%` }}>
                {sec === 0 ? '0 s' : sec}
              </span>
            ))}
          </div>
        </div>

        {/* Every event of the run, in order. A click plays from just before it. */}
        <div>
          {rows.map((ev, i) => {
            const kind = KIND[ev.kind];
            const age = now - ev.t;
            const { task, body } = splitEvent(ev.text);
            const [taskId = '', ...taskRest] = task.split(' ');
            const taskNote = taskRest.join(' ');
            const words = body.split(' ');
            const streamDur = Math.min(1.0, Math.max(0.45, words.length * 0.04));
            const isStreaming = playing && kind.action && body.length > 0 && age >= 0 && age < streamDur;
            const shownCount = isStreaming
              ? Math.max(1, Math.ceil((age / streamDur) * words.length))
              : words.length;
            const shownHead = words.slice(0, shownCount).join(' ');
            const hiddenTail = words.slice(shownCount).join(' ');
            return (
              <button
                key={`${ev.t}-${ev.kind}-${i}`}
                type="button"
                onClick={() => startPlaybackAt(Math.max(0, ev.t - 0.8))}
                className={`w-full text-left grid grid-cols-[3rem_5.75rem_minmax(0,1fr)] gap-x-4 items-baseline py-2.5 border-t border-[var(--theme-border)]/70 cursor-pointer transition-[opacity,background-color] duration-200 ${
                  reached(ev.t) ? 'opacity-100' : 'opacity-30'
                } ${i === latest ? 'bg-[var(--accent-subtle)]' : ''}`}
              >
                <span className="font-mono text-xs text-[var(--theme-text-muted)] tabular-nums text-right">
                  {ev.t.toFixed(1)} s
                </span>
                <span className={`font-mono text-xs ${kind.action ? 'font-medium' : ''}`} style={{ color: kind.color }}>
                  {kind.tag}
                  {taskId && ` ${taskId}`}
                </span>
                <span
                  className={`break-words ${
                    !kind.action
                      ? 'font-mono text-xs leading-relaxed text-[var(--theme-text-muted)]'
                      : ev.kind === 'say'
                        ? 'text-base leading-snug font-medium text-[var(--theme-text-primary)]'
                        : 'text-sm leading-snug text-[var(--theme-text-primary)]'
                  }`}
                >
                  {taskNote && (
                    <span className="font-mono text-xs text-[var(--theme-text-muted)] mr-1.5">{taskNote}</span>
                  )}
                  {shownHead}
                  {isStreaming && (
                    <span aria-hidden="true" className="relative inline-block w-0 h-[0.85em] align-[-0.1em]">
                      <span className="absolute left-[1px] inset-y-0 w-[1.5px] bg-current opacity-60" />
                    </span>
                  )}
                  {hiddenTail && (
                    <span aria-hidden="true" className="invisible">
                      {` ${hiddenTail}`}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </figure>
  );
}
