import { useEffect, useMemo, useState } from 'react';
import { STANDALONE } from './api/soluteTransport';
import ObservedData from './components/ObservedData';
import ValueControl from './components/ValueControl';
import ResultsChart, { ConcentrationVisibility, StationStyle } from './components/ResultsChart/ResultsChart';
import { CONTROL_GROUPS, ControlSpec, DEFAULT_VALUES, SOURCE_CONTROLS, readValue, writeValue } from './controls';
import { formatDistance, timeAxisFor } from './format';
import { ObservedSet, loadObserved, parseSet, saveObserved } from './observed';
import { rampColour, readTheme } from './theme';
import { ControlValues, SimulationRequest, SourceMode } from './types';
import { Plan, useSimulation } from './useSimulation';
import './App.css';

/** Typical solver time per segment-step (s): in the standalone page's WebAssembly, or in the API. */
const SECONDS_PER_SEGMENT_STEP = STANDALONE ? 6.5e-8 : 8e-9;
/** Segment-steps above which a run waits for the Run button (about two seconds of solver time). */
const AUTO_RUN_LIMIT = Math.round(2 / SECONDS_PER_SEGMENT_STEP);

const CONCENTRATIONS: { key: keyof ConcentrationVisibility; label: string; mark: string }[] = [
  { key: 'mainChannel', label: 'Main channel C', mark: '' },
  { key: 'storageZone', label: 'Storage zone C_S', mark: 'dotted' },
  { key: 'sorbed', label: 'Sorbed C_sed', mark: 'dashed' },
];

const SOURCES: { mode: SourceMode; label: string; description: string }[] = [
  {
    mode: 'pulse',
    label: 'Pulse',
    description: 'A tracer injected upstream at C₀ from t = 0 for a duration τ, after which the reach returns to its background state.',
  },
  {
    mode: 'step',
    label: 'Step',
    description: 'A source switched on upstream at t = 0 and held at C₀.',
  },
  {
    mode: 'slug',
    label: 'Slug',
    description: 'A mass M dumped upstream all at once at t = 0, carried in by the flow.',
  },
];

/** A request with what the chart needs to draw each of its stations. */
interface RunPlan extends Plan {
  /** Drawing of each result station; one without a label is named by its distance. */
  styles: { label?: string; colour: string }[];
}

export default function App() {
  const theme = useMemo(readTheme, []);
  const [values, setValues] = useState<ControlValues>(DEFAULT_VALUES);
  const [observed, setObserved] = useState<ObservedSet[]>(loadObserved);
  const [visible, setVisible] = useState<ConcentrationVisibility>({
    mainChannel: true,
    storageZone: false,
    sorbed: false,
  });

  useEffect(() => saveObserved(observed), [observed]);

  const observedColours = observed.map((_, i) => theme.categorical[i % theme.categorical.length]);
  const parsed = useMemo(() => observed.map((o) => ({ id: o.id, ...parseSet(o) })), [observed]);

  // Plan inputs from the data sets; edits to their data alone do not rerun the simulation.
  const observedKey = JSON.stringify(observed.map((o) => [o.id, o.name, o.distance]));

  const plan = useMemo<RunPlan>(() => {
    const sets = JSON.parse(observedKey) as [string, string, number | null][];
    const n = Math.max(0, Math.round(values.stationCount));
    const styles: RunPlan['styles'] = [];
    for (let k = 0; k < n; k++) styles.push({ colour: rampColour(theme.ramp, n > 1 ? k / (n - 1) : 1) });
    const stations: number[] = [];
    const observedStation: Record<string, number> = {};
    sets.forEach(([id, name, distance], i) => {
      if (distance === null || !Number.isFinite(distance)) return;
      observedStation[id] = styles.length;
      stations.push(distance);
      styles.push({ label: `${name} model`, colour: theme.categorical[i % theme.categorical.length] });
    });
    if (styles.length === 0) {
      stations.push(values.reachLength);
      styles.push({ colour: theme.ramp[theme.ramp.length - 1] });
    }
    const request: SimulationRequest = {
      reachLength: values.reachLength,
      totalDuration: values.totalDuration,
      dt: values.dt,
      dx: values.dx,
      source: values.source,
      upstreamConcentration: values.upstreamConcentration,
      pulseDuration: values.pulseDuration,
      slugMass: values.slugMass,
      stationCount: n,
      stations,
      parameters: values.parameters,
      maxSegmentSteps: AUTO_RUN_LIMIT,
    };
    return { request, styles, observedStation };
  }, [values, observedKey, theme]);

  const { shown, grid, fits, error, busy, run } = useSimulation(plan, parsed);
  const auto = grid === null || grid.segmentSteps <= AUTO_RUN_LIMIT;
  const stale = shown?.plan !== plan;
  const timeAxis = timeAxisFor(shown?.plan.request.totalDuration ?? values.totalDuration);
  const stationStyles = shown?.plan.styles.map<StationStyle>((s, i) => ({
    label: s.label ?? `x = ${formatDistance(shown.curves.stations[i].distance)}`,
    colour: s.colour,
  }));
  const segmentCentres = observed.map((o) => {
    const station = shown?.plan.observedStation[o.id];
    return shown && station !== undefined ? shown.curves.stations[station].segmentCentre : null;
  });

  const setValue = (spec: ControlSpec) => (v: number) => setValues((prev) => writeValue(prev, spec, v));
  const source = SOURCES.find((s) => s.mode === values.source)!;

  return (
    <main className="shell wide">
      <header>
        <p className="eyebrow">VADER · OTIS transient-storage model</p>
        <h1>Solute breakthrough along a stream reach</h1>
        <p className="standfirst">
          Breakthrough curves at stations along the reach, for a pulse, a step or a slug source
          upstream. Move a slider or type a value and the simulation reruns; add observed data sets
          to compare.
        </p>
      </header>

      <div className="workbench">
        <div className="chart-pane">
          <article className="plot-card">
            <header>
              <h3>Breakthrough curves · {source.label.toLowerCase()} source</h3>
              <span className="grid-size">
                {grid && !error && `${fmt(grid.segmentCount)} segments × ${fmt(grid.timeStepCount)} time steps`}
              </span>
            </header>
            <div className="chart-status">
              <span className="legend">
                {CONCENTRATIONS.map((s) => (
                  <label key={s.key} className="legend-key concentration-toggle">
                    <input
                      type="checkbox"
                      checked={visible[s.key]}
                      onChange={(e) => setVisible({ ...visible, [s.key]: e.target.checked })}
                    />
                    <i className={`legend-mark ${s.mark}`} />
                    {s.label}
                  </label>
                ))}
              </span>
              <span className="chips">
                {busy && <span className="chip c2">running</span>}
                {!busy && stale && !error && <span className="chip pending">not yet run</span>}
                {error && <span className="chip c3">last run failed</span>}
              </span>
              {!auto && (
                <button type="button" className="button" onClick={run} disabled={busy}>
                  Run · about {fmtSeconds(grid.segmentSteps * SECONDS_PER_SEGMENT_STEP)}
                </button>
              )}
            </div>
            {stationStyles && (
              <span className="chips station-key">
                {stationStyles.map((s) => (
                  <span key={s.label} className="chip" style={{ color: s.colour }}>
                    {s.label}
                  </span>
                ))}
              </span>
            )}
            {error && (
              <div className="warning" role="alert">
                <p>{error}</p>
              </div>
            )}
            <div className={`chart-frame${stale ? ' stale' : ''}`}>
              {shown && stationStyles ? (
                <ResultsChart
                  curves={shown.curves}
                  styles={stationStyles}
                  observed={observed.map((o, i) => ({
                    name: o.name,
                    colour: observedColours[i],
                    points: parsed[i].points,
                  }))}
                  visible={visible}
                  timeAxis={timeAxis}
                  theme={theme}
                  revision={`${shown.plan.request.source}:${shown.plan.request.totalDuration}`}
                />
              ) : (
                <p className="chart-empty">{busy ? 'Running…' : 'No results yet.'}</p>
              )}
            </div>
            {!auto && (
              <p className="plot-caption">
                This grid has {fmt(grid.segmentSteps)} segment-steps, so it runs only on <b>Run</b>.
                Curves update live below {fmt(AUTO_RUN_LIMIT)}.
              </p>
            )}
          </article>
        </div>

        <div className="controls">
          <section className="control-group">
            <div className="section-head">
              <h2>Upstream source</h2>
            </div>
            <div className="segmented" role="group" aria-label="Source type">
              {SOURCES.map((s) => (
                <button
                  key={s.mode}
                  type="button"
                  aria-pressed={values.source === s.mode}
                  onClick={() => setValues((prev) => ({ ...prev, source: s.mode }))}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <p className="lede source-note">{source.description}</p>
            {SOURCE_CONTROLS.filter((spec) => spec.sources?.includes(values.source)).map((spec) => (
              <ValueControl key={spec.key} spec={spec} value={readValue(values, spec)} onChange={setValue(spec)} />
            ))}
          </section>

          <section className="control-group">
            <div className="section-head">
              <h2>Observed data</h2>
              <span className="count">{observed.length} sets</span>
            </div>
            <ObservedData
              sets={observed}
              parsed={parsed}
              fits={observed.map((o) => fits[o.id] ?? null)}
              segmentCentres={segmentCentres}
              colours={observedColours}
              defaultDistance={values.reachLength}
              onChange={setObserved}
            />
          </section>

          {CONTROL_GROUPS.map((group) => (
            <section key={group.title} className="control-group">
              <div className="section-head">
                <h2>{group.title}</h2>
                <span className="count">{group.controls.length} values</span>
              </div>
              {group.controls.map((spec) => (
                <ValueControl key={spec.key} spec={spec} value={readValue(values, spec)} onChange={setValue(spec)} />
              ))}
            </section>
          ))}
          <button type="button" className="button" onClick={() => setValues(DEFAULT_VALUES)}>
            Reset controls to defaults
          </button>
        </div>
      </div>

      <footer>
        <p>
          {STANDALONE
            ? 'Simulated in this page by the SoluteTransport solver.'
            : 'Simulated by the SoluteTransport solver behind the VADERUI API.'}{' '}
          Sliders cover typical ranges; a typed value can be anything the solver accepts.
          Observed data sets stay in this browser.
        </p>
      </footer>
    </main>
  );
}

function fmt(n: number): string {
  return Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '∞';
}

function fmtSeconds(s: number): string {
  if (!Number.isFinite(s)) return '∞';
  if (s < 60) return `${Math.max(1, Math.round(s))} s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  return `${Math.round(s / 3600)} h`;
}
