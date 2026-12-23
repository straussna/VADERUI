import { useCallback, useEffect, useRef, useState } from 'react';
import { describeError, runFit, runSimulation } from './api/soluteTransport';
import { BreakthroughCurves, FitStatistics, ObservedPoint, ReachGrid, SimulationRequest } from './types';

/** A request with which of its stations each observed data set is compared at. */
export interface Plan {
  request: SimulationRequest;
  /** Result station index of each observed data set, by id. */
  observedStation: Record<string, number>;
}

export interface ObservedSeries {
  id: string;
  points: ObservedPoint[];
}

/** Fit of each observed data set to the curves, by id. */
export type Fits = Record<string, FitStatistics | null>;

/** Curves with the plan whose request produced them. */
interface Shown<P extends Plan> {
  curves: BreakthroughCurves;
  plan: P;
}

export interface SimulationState<P extends Plan> {
  shown: Shown<P> | null;
  /** Grid of the last accepted request. */
  grid: ReachGrid | null;
  /** Fits of the current observed data to the shown curves; empty until they are computed. */
  fits: Fits;
  error: string | null;
  busy: boolean;
  /** Runs the newest plan whatever its grid size. */
  run: () => void;
}

const NO_FITS: Fits = {};

/**
 * Runs each new plan whose grid is within its request's maxSegmentSteps;
 * larger grids run only through `run`. At most one simulation is in flight. A
 * change made while one runs is sent when it returns, so only the newest plan
 * is run. Observed data that changes alone is compared with the shown curves
 * without a simulation.
 */
export function useSimulation<P extends Plan>(plan: P, observed: ObservedSeries[]): SimulationState<P> {
  const [shown, setShown] = useState<Shown<P> | null>(null);
  const [grid, setGrid] = useState<ReachGrid | null>(null);
  const [fitted, setFitted] = useState<{ shown: Shown<P>; observed: ObservedSeries[]; fits: Fits } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const latest = useRef(plan);
  latest.current = plan;
  const latestObserved = useRef(observed);
  latestObserved.current = observed;
  const inFlight = useRef(false);

  const send = useCallback(function send(anyGrid: boolean) {
    if (inFlight.current) return;
    const sent = latest.current;
    inFlight.current = true;
    setBusy(true);
    runSimulation(anyGrid ? { ...sent.request, maxSegmentSteps: null } : sent.request)
      .then(async (response) => {
        if (response.curves) {
          const next = { curves: response.curves, plan: sent };
          const compared = latestObserved.current;
          const fits = await fitAll(next, compared);
          setShown(next);
          setFitted({ shown: next, observed: compared, fits });
        }
        setGrid(response.grid);
        setError(null);
      })
      .catch((e: unknown) => setError(describeError(e)))
      .finally(() => {
        inFlight.current = false;
        if (latest.current !== sent) send(false);
        else setBusy(false);
      });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => send(false), 30);
    return () => clearTimeout(timer);
  }, [plan, send]);

  const current = fitted !== null && fitted.shown === shown && fitted.observed === observed;
  useEffect(() => {
    if (!shown || current) return;
    let superseded = false;
    fitAll(shown, observed)
      .then((fits) => {
        if (!superseded) setFitted({ shown, observed, fits });
      })
      .catch((e: unknown) => {
        if (!superseded) setError(describeError(e));
      });
    return () => {
      superseded = true;
    };
  }, [shown, observed, current]);

  const run = useCallback(() => send(true), [send]);
  return { shown, grid, fits: current ? fitted.fits : NO_FITS, error, busy, run };
}

async function fitAll({ curves, plan }: Shown<Plan>, observed: ObservedSeries[]): Promise<Fits> {
  const compared = observed.filter((o) => o.points.length > 0 && plan.observedStation[o.id] !== undefined);
  if (compared.length === 0) return NO_FITS;
  const fits = await runFit({
    time: curves.time,
    series: compared.map((o) => ({
      points: o.points,
      model: curves.stations[plan.observedStation[o.id]].mainChannel,
    })),
  });
  return Object.fromEntries(compared.map((o, i) => [o.id, fits[i]]));
}
