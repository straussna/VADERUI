import { ObservedPoint } from './types';

/** An observed data set: concentrations observed over time at one distance, entered for comparison with the model. */
export interface ObservedSet {
  id: string;
  name: string;
  /** Distance from the upstream boundary (m). */
  distance: number;
  timeUnit: TimeUnit;
  concentrationUnit: ConcentrationUnit;
  /** Pasted or loaded text: one "time, concentration" pair per line. */
  text: string;
}

export type TimeUnit = 's' | 'min' | 'h';
export type ConcentrationUnit = 'kg/m³' | 'g/m³' | 'mg/m³';

export const TIME_UNITS: Record<TimeUnit, number> = { s: 1, min: 60, h: 3600 };
/** Factor to kg/m³. g/m³ equals mg/L. */
export const CONCENTRATION_UNITS: Record<ConcentrationUnit, number> = {
  'kg/m³': 1,
  'g/m³': 1e-3,
  'mg/m³': 1e-6,
};

export interface ParsedSet {
  points: ObservedPoint[];
  /** Non-blank lines that do not start with two numbers. */
  skipped: number;
}

/**
 * Reads one point per line from the first two numbers on the line, separated
 * by commas, semicolons, tabs or spaces. Header and other lines without two
 * leading numbers are skipped.
 */
export function parseSet(set: ObservedSet): ParsedSet {
  const timeFactor = TIME_UNITS[set.timeUnit];
  const concentrationFactor = CONCENTRATION_UNITS[set.concentrationUnit];
  const points: ObservedPoint[] = [];
  let skipped = 0;
  for (const line of set.text.split(/\r?\n/)) {
    if (line.trim() === '') continue;
    const fields = line.trim().split(/[,;\t ]+/);
    const time = Number(fields[0]);
    const concentration = Number(fields[1]);
    if (fields.length < 2 || !Number.isFinite(time) || !Number.isFinite(concentration)) {
      skipped++;
      continue;
    }
    points.push({ time: time * timeFactor, concentration: concentration * concentrationFactor });
  }
  points.sort((p, q) => p.time - q.time);
  return { points, skipped };
}

const LOCAL_STORAGE_KEY = 'vader.observed';

export function loadObserved(): ObservedSet[] {
  try {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
    const parsed: unknown = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? (parsed as ObservedSet[]) : [];
  } catch {
    return [];
  }
}

export function saveObserved(sets: ObservedSet[]): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(sets));
  } catch {
    // Storage is unavailable; the data lasts for this page only.
  }
}
