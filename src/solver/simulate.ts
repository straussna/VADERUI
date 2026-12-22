import { SimulationResponse, SimulationRequest, StationResult } from '../types';
import { Stream, roundHalfEven } from './stream';

const MAX_TIME_SAMPLES = 1000;

/**
 * The standalone page's equivalent of POST /api/simulate: the same validation,
 * upstream boundary, sampling and station segments. Throws an Error with the
 * API's message for a rejected request.
 */
export function simulate(req: SimulationRequest): SimulationResponse {
  if (req.reachLength <= 0) throw new Error('reachLength must be positive.');
  if (req.totalDuration <= 0) throw new Error('totalDuration must be positive.');
  if (req.dt <= 0) throw new Error('dt must be positive.');
  if (req.dx <= 0) throw new Error('dx must be positive.');
  if (req.source !== 'pulse' && req.source !== 'step' && req.source !== 'slug')
    throw new Error('source must be "pulse", "step" or "slug".');
  if (req.source === 'pulse' && !(req.pulseDuration >= 0)) throw new Error('pulseDuration must not be negative.');
  if (req.source === 'slug' && req.parameters.q <= 0) throw new Error('Q must be positive for a slug source.');
  if (req.stations.length === 0) throw new Error('stations must hold at least one distance.');
  if (req.stations.some((x) => !Number.isFinite(x))) throw new Error('stations must be finite distances.');

  // One upstream-boundary value per time level. A step holds C0 throughout. A
  // pulse of n = round(tau / dt) steps holds C0 for levels 0 … n - 1 and C0 / 2
  // at level n, so its inflow is Q C0 n dt; every other level is zero, so n = 0
  // injects nothing. A slug sets
  // level 0 to 2 M / (Q dt), so the first step's inflow carries M.
  const timeStepCount = roundHalfEven(req.totalDuration / req.dt);
  const boundaryConcentrations = new Float64Array(Math.max(timeStepCount, 0) + 1);
  if (req.source === 'step') boundaryConcentrations.fill(req.upstreamConcentration);
  else if (req.source === 'pulse') {
    const n = roundHalfEven(req.pulseDuration / req.dt);
    boundaryConcentrations.fill(req.upstreamConcentration, 0, Math.min(n, boundaryConcentrations.length));
    if (n > 0 && n < boundaryConcentrations.length) boundaryConcentrations[n] = req.upstreamConcentration / 2;
  } else boundaryConcentrations[0] = (2 * req.slugMass) / (req.parameters.q * req.dt);

  const stream = new Stream(req.reachLength, req.totalDuration, req.dt, req.dx, boundaryConcentrations, req.parameters);

  // At most MAX_TIME_SAMPLES + 1 evenly strided levels from 0, ending at timeStepCount.
  const stride = Math.floor((stream.timeStepCount + MAX_TIME_SAMPLES - 1) / MAX_TIME_SAMPLES);
  const timeLevels: number[] = [];
  for (let j = 0; j < stream.timeStepCount; j += stride) timeLevels.push(j);
  timeLevels.push(stream.timeStepCount);

  const segments = req.stations.map((x) =>
    Math.min(Math.max(Math.floor(x / req.dx), 0), stream.segmentCount - 1),
  );

  const result = stream.simulate(timeLevels, segments);
  const stations: StationResult[] = req.stations.map((distance, s) => ({
    distance,
    segmentCentre: (segments[s] + 0.5) * req.dx,
    mainChannel: Array.from(result.c[s]),
    storageZone: Array.from(result.cs[s]),
    sorbed: Array.from(result.csed[s]),
  }));
  return { time: timeLevels.map((j) => j * req.dt), stations };
}
