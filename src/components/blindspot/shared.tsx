'use client';

import type { ReactNode } from 'react';
import raw from './data.json';
import './blindspot.css';

// Data comes from scripts/blindspot/extract.py, which reads the lab runs.
// A count is [lost, of]: how many questions a cut broke out of how many were asked.

export type Count = [number, number];

type EditQuestion = { q: string; before: string; after: { both: string }; lost: { both: number } };
export type Feeder = { l: number; n: number; mean: number; writes: string[]; fires_at?: string; feeds_n?: number; feeds?: { l: number; n: number }[] };
export type LaneNeuron = { l: number; n: number; drop: number; writes: string[]; tokens: string[]; clues: string[]; feeds_n: number; feeds: [number, number][] };
type Lane = { name: string; n: number; neurons: LaneNeuron[] };
type MapQuestion = { q: string; before: string; after: Record<string, string>; lost: Record<string, number> };

export type MapNeuron = { l: number; n: number; label: string; fires_at: string; writes: string[] };
export type ConceptMapData = {
  run: string;
  says: string;
  cut: string;
  rows: { name: string; neurons: MapNeuron[]; answers: { thing: string; answer: string }[] }[];
  shared: MapNeuron[];
  lost: Count;
  others?: Count;
};

export type ParisLondonNeuron = {
  l: number;
  n: number;
  writes: string[];
  clean: number;
  edited: number;
  london: number;
  other_cities: number;
  general: number;
};

export const data = raw as unknown as {
  maps: Record<string, ConceptMapData>;
  label: Record<string, string>;
  edit: { qwen3: { run: string; topics: Record<string, { neurons: number; questions: EditQuestion[] }>; totals: Record<string, Count> } };
  route: { qwen3: { runs: string[]; rows: Record<string, Count> } };
  map: {
    runs: string[];
    topics: Record<string, { n_sources: number; sources: Feeder[]; targets: { l: number; n: number; writes: string[] }[]; questions: MapQuestion[]; lanes?: Lane[]; top?: [number, number] }>;
    checks: Record<string, Record<string, Count>>;
  };
  paris_london: { neurons: ParisLondonNeuron[]; causal: [string, string, string][] };
  qwen35_map: { model: string; rows: Record<string, Count>; checks: Record<string, Count> };
  depth_relearn: {
    layers: number[];
    uds: Record<string, { mean: number; by_layer: number[] }>;
    relearn: Record<string, { before: Count; after: Count }>;
  };
};

export const percent = (c: Count) => Math.round((c[0] / c[1]) * 100);

/** The frame of one figure: a lettered title, the drawing, a caption. */
export function Figure({ letter, title, aside, children, caption }: { letter: string; title: string; aside?: ReactNode; children: ReactNode; caption: ReactNode }) {
  return (
    <figure className="bs">
      <div className="bs-top">
        <span className="bs-title">
          <b>{letter}</b>
          {title}
        </span>
        {aside}
      </div>
      {children}
      <figcaption className="bs-caption">{caption}</figcaption>
    </figure>
  );
}
