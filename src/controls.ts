import { ControlValues, SourceMode, StreamParametersDto } from './types';

type TopKey = Exclude<keyof ControlValues, 'parameters' | 'source'>;
type ParamKey = keyof StreamParametersDto;

/**
 * One control. The slider spans [min, max]; a typed value may lie anywhere.
 * `log` sliders are logarithmic, and with `zero` their leftmost position is 0.
 * A control with `sources` set shows only for those source modes.
 */
export interface ControlSpec {
  key: TopKey | ParamKey;
  inParameters: boolean;
  label: string;
  symbol: string;
  unit: string;
  min: number;
  max: number;
  scale: 'linear' | 'log';
  zero?: boolean;
  integer?: boolean;
  sources?: SourceMode[];
}

export interface ControlGroup {
  title: string;
  controls: ControlSpec[];
}

const top = (key: TopKey, rest: Omit<ControlSpec, 'key' | 'inParameters'>): ControlSpec =>
  ({ key, inParameters: false, ...rest });
const param = (key: ParamKey, rest: Omit<ControlSpec, 'key' | 'inParameters'>): ControlSpec =>
  ({ key, inParameters: true, ...rest });

export const DEFAULT_VALUES: ControlValues = {
  reachLength: 50,
  totalDuration: 1800,
  dt: 0.25,
  dx: 0.1,
  source: 'pulse',
  upstreamConcentration: 1,
  pulseDuration: 300,
  slugMass: 1,
  stationCount: 4,
  parameters: {
    a: 1,
    aS: 0.1,
    cL: 0,
    d: 0.05,
    q: 0.1,
    qLin: 0,
    alpha: 0.001,
    chatS: 0,
    kd: 0,
    lambda: 0,
    lambdaS: 0,
    lambdaHat: 0,
    lambdaHatS: 0,
    rho: 0,
    qLout: 0,
  },
};

export const SOURCE_CONTROLS: ControlSpec[] = [
  top('upstreamConcentration', { label: 'Upstream concentration', symbol: 'C₀', unit: 'kg/m³', min: 0, max: 10, scale: 'linear', sources: ['pulse', 'step'] }),
  top('pulseDuration', { label: 'Pulse duration', symbol: 'τ', unit: 's', min: 1, max: 14400, scale: 'log', sources: ['pulse'] }),
  top('slugMass', { label: 'Slug mass', symbol: 'M', unit: 'kg', min: 0.001, max: 100, scale: 'log', zero: true, sources: ['slug'] }),
];

export const CONTROL_GROUPS: ControlGroup[] = [
  {
    title: 'Flow and channel',
    controls: [
      param('q', { label: 'Upstream flow rate', symbol: 'Q', unit: 'm³/s', min: 0.001, max: 10, scale: 'log', zero: true }),
      param('a', { label: 'Main-channel area', symbol: 'A', unit: 'm²', min: 0.01, max: 10, scale: 'log' }),
      param('d', { label: 'Dispersion coefficient', symbol: 'D', unit: 'm²/s', min: 0.001, max: 10, scale: 'log', zero: true }),
      param('qLin', { label: 'Lateral inflow rate', symbol: 'q_LIN', unit: 'm²/s', min: 1e-5, max: 0.1, scale: 'log', zero: true }),
      param('qLout', { label: 'Lateral outflow rate', symbol: 'q_LOUT', unit: 'm²/s', min: 1e-5, max: 0.1, scale: 'log', zero: true }),
      param('cL', { label: 'Lateral inflow concentration', symbol: 'C_L', unit: 'kg/m³', min: 0, max: 10, scale: 'linear' }),
    ],
  },
  {
    title: 'Storage zone',
    controls: [
      param('aS', { label: 'Storage-zone area', symbol: 'A_S', unit: 'm²', min: 0.001, max: 10, scale: 'log', zero: true }),
      param('alpha', { label: 'Exchange coefficient', symbol: 'α', unit: '1/s', min: 1e-6, max: 0.1, scale: 'log', zero: true }),
      param('chatS', { label: 'Background storage-zone concentration', symbol: 'Ĉ_S', unit: 'kg/m³', min: 0, max: 10, scale: 'linear' }),
      param('lambdaS', { label: 'Storage-zone decay coefficient', symbol: 'λ_S', unit: '1/s', min: 1e-7, max: 0.01, scale: 'log', zero: true }),
      param('lambdaHatS', { label: 'Storage-zone sorption rate coefficient', symbol: 'λ̂_S', unit: '1/s', min: 1e-7, max: 0.01, scale: 'log', zero: true }),
    ],
  },
  {
    title: 'Main-channel reactions',
    controls: [
      param('lambda', { label: 'Decay coefficient', symbol: 'λ', unit: '1/s', min: 1e-7, max: 0.01, scale: 'log', zero: true }),
      param('lambdaHat', { label: 'Sorption rate coefficient', symbol: 'λ̂', unit: '1/s', min: 1e-7, max: 0.01, scale: 'log', zero: true }),
      param('kd', { label: 'Distribution coefficient', symbol: 'K_d', unit: 'm³/kg', min: 1e-4, max: 10, scale: 'log', zero: true }),
      param('rho', { label: 'Accessible sediment', symbol: 'ρ', unit: 'kg/m³', min: 1, max: 5000, scale: 'log', zero: true }),
    ],
  },
  {
    title: 'Grid and time',
    controls: [
      top('reachLength', { label: 'Reach length', symbol: 'L', unit: 'm', min: 5, max: 500, scale: 'log' }),
      top('totalDuration', { label: 'Simulation duration', symbol: 'T', unit: 's', min: 60, max: 14400, scale: 'log' }),
      top('dt', { label: 'Time step', symbol: 'Δt', unit: 's', min: 0.05, max: 60, scale: 'log' }),
      top('dx', { label: 'Segment length', symbol: 'Δx', unit: 'm', min: 0.02, max: 10, scale: 'log' }),
      top('stationCount', { label: 'Evenly spaced stations', symbol: 'n', unit: '', min: 0, max: 8, scale: 'linear', integer: true }),
    ],
  },
];

export function readValue(values: ControlValues, spec: ControlSpec): number {
  return spec.inParameters
    ? values.parameters[spec.key as ParamKey]
    : values[spec.key as TopKey];
}

export function writeValue(
  values: ControlValues,
  spec: ControlSpec,
  value: number
): ControlValues {
  return spec.inParameters
    ? { ...values, parameters: { ...values.parameters, [spec.key]: value } }
    : { ...values, [spec.key]: value };
}

/** Number of positions on every slider. */
export const SLIDER_POSITIONS = 1000;

/** Slider position of `value`, pinned to the ends when the value lies outside [min, max]. */
export function toPosition(spec: ControlSpec, value: number): number {
  const clamp = (p: number, lo: number) => Math.min(SLIDER_POSITIONS, Math.max(lo, p));
  if (spec.scale === 'linear')
    return clamp(((value - spec.min) / (spec.max - spec.min)) * SLIDER_POSITIONS, 0);
  if (spec.zero && value <= 0) return 0;
  const start = spec.zero ? 1 : 0;
  if (value <= 0) return start;
  const f = Math.log(value / spec.min) / Math.log(spec.max / spec.min);
  return clamp(start + f * (SLIDER_POSITIONS - start), start);
}

/** Value at slider position `position`, rounded to three significant figures. */
export function fromPosition(spec: ControlSpec, position: number): number {
  let value: number;
  if (spec.scale === 'linear') {
    value = spec.min + (position / SLIDER_POSITIONS) * (spec.max - spec.min);
  } else {
    if (spec.zero && position === 0) return 0;
    const start = spec.zero ? 1 : 0;
    const f = (position - start) / (SLIDER_POSITIONS - start);
    value = spec.min * Math.pow(spec.max / spec.min, f);
  }
  if (spec.integer) return Math.round(value);
  return value === 0 ? 0 : Number(value.toPrecision(3));
}

export function isBeyondSlider(spec: ControlSpec, value: number): boolean {
  if (spec.zero && value === 0) return false;
  return value < spec.min || value > spec.max;
}
