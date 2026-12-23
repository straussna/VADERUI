/// <summary>
/// DTO mirroring <see cref="SoluteTransport.ReachParameters"/>.
/// All physical and chemical parameters describing a reach.
/// </summary>
export interface ReachParametersDto {
  /** Main-channel cross-sectional area (m²). */
  a: number;
  /** Storage-zone cross-sectional area (m²); may be zero when alpha is zero. */
  aS: number;
  /** Lateral inflow solute concentration (kg/m³). */
  cL: number;
  /** Longitudinal dispersion coefficient (m²/s). */
  d: number;
  /** Volumetric flow rate at the upstream boundary (m³/s); downstream, dQ/dx = qLin - qLout. */
  q: number;
  /** Lateral inflow rate per unit length (m²/s). */
  qLin: number;
  /** Storage-zone exchange coefficient α (1/s). */
  alpha: number;
  /** Background storage-zone solute concentration Ĉ_S (kg/m³). */
  cHatS: number;
  /** Distribution coefficient K_d (m³/kg). */
  kd: number;
  /** Main-channel first-order decay coefficient λ (1/s). */
  lambda: number;
  /** Storage-zone first-order decay coefficient λ_S (1/s). */
  lambdaS: number;
  /** Main-channel sorption rate coefficient λ̂ (1/s). */
  lambdaHat: number;
  /** Storage-zone sorption rate coefficient λ̂_S (1/s). */
  lambdaHatS: number;
  /** Mass of accessible streambed sediment per volume of water ρ (kg/m³). */
  rho: number;
  /** Lateral outflow rate per unit length (m²/s). */
  qLout: number;
}

/**
 * "pulse": a constant concentration held upstream from t = 0 for a set duration, then zero;
 * "step": a constant concentration switched on upstream at t = 0 and held;
 * "slug": a mass dumped upstream at t = 0.
 */
export type SourceMode = 'pulse' | 'step' | 'slug';

/** Values the page's controls edit. */
export interface ControlValues {
  /** Length of the reach (m). */
  reachLength: number;
  /** Simulation duration (s). */
  totalDuration: number;
  /** Time-step size (s). */
  dt: number;
  /** Spatial segment length (m). */
  dx: number;
  source: SourceMode;
  /** Upstream-boundary concentration of a pulse or step source (kg/m³). */
  upstreamConcentration: number;
  /** Injection duration of a pulse source (s). */
  pulseDuration: number;
  /** Solute mass of a slug source (kg). */
  slugMass: number;
  /** Number of evenly spaced stations, at reachLength * k / stationCount for k = 1 … stationCount. */
  stationCount: number;
  /** Physical and chemical parameters of the reach. */
  parameters: ReachParametersDto;
}

/** Request body of POST /api/simulate. */
export interface SimulationRequest {
  reachLength: number;
  totalDuration: number;
  dt: number;
  dx: number;
  source: SourceMode;
  upstreamConcentration: number;
  pulseDuration: number;
  slugMass: number;
  /** Distances from the upstream boundary (m) at which concentrations are returned. */
  stations: number[];
  parameters: ReachParametersDto;
}

export interface StationResult {
  /** Requested distance from the upstream boundary (m). */
  distance: number;
  /** Centre of the segment containing the station (m). */
  segmentCentre: number;
  /** Main-channel solute concentration at each sample (kg/m³). */
  mainChannel: number[];
  /** Storage-zone solute concentration at each sample (kg/m³). */
  storageZone: number[];
  /** Sorbed solute concentration at each sample (kg/kg). */
  sorbed: number[];
}

/** Response of POST /api/simulate. */
export interface SimulationResponse {
  /** Simulation time of each sample (s). */
  time: number[];
  /** One result per requested station, in request order. */
  stations: StationResult[];
}
